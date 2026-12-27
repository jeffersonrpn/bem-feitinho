import type {
  HistoricalCalculation,
  Fee,
  Money,
  PricingAdjustment,
  PricingFee,
  PricingInput,
  PricingResult,
} from "../types";
import { applyContextScore } from "../context-score";
import { estimateLaborUnitValue } from "../labor-rate";

import {
  addMoney,
  calculateMargin,
  multiplyMoney,
  numberOrZero,
  toCents,
} from "../engine";

import type {
  CrochetInput,
} from "./types";
import { crochetCalculator } from "./config";

function getField(fieldId: string) {
  const field = crochetCalculator.fields.find(
    (item) => item.id === fieldId,
  );

  if (!field) {
    throw new Error(`Campo de cálculo não encontrado: ${fieldId}.`);
  }

  return field;
}

function getOptionMultiplier(
  fieldId: string,
  optionId: string | undefined,
) {
  if (!optionId) {
    return 1;
  }

  return getField(fieldId).options?.find(
    (option) => option.id === optionId,
  )?.multiplier ?? 1;
}

function getLinearMultiplier(
  fieldId: string,
  value: number,
) {
  const field = getField(fieldId);
  const multiplier = field.multiplier;

  if (multiplier?.type !== "linear") {
    return 1;
  }

  if (
    !Number.isFinite(value) ||
    (field.min !== undefined && value < field.min) ||
    (field.max !== undefined && value > field.max)
  ) {
    throw new Error("Complexity must be between 1 and 10.");
  }

  return multiplier.base +
    (value - multiplier.referenceValue) * multiplier.step;
}

function getOptionalLinearMultiplier(
  fieldId: string,
  value: number | undefined,
) {
  return value === undefined
    ? 1
    : getLinearMultiplier(fieldId, value);
}

function getEffortUnits(input: PricingInput) {
  const crochetInput = input as CrochetInput;
  const complexity = getLinearMultiplier(
    "complexity",
    numberOrZero(crochetInput.complexity),
  );
  const size = getOptionalLinearMultiplier("sizeCm", crochetInput.sizeCm);
  const design = getOptionMultiplier("design", crochetInput.design);
  const style = getOptionMultiplier("style", crochetInput.style);

  return complexity * size * design * style;
}

function getTimeMultiplier(input: PricingInput) {
  return getLinearMultiplier(
    "totalTime",
    numberOrZero((input as CrochetInput).totalTime),
  );
}

// Total time used to be optional, so older projects may not have it. Without it
// the labor rate cannot be derived from the project's price.
function hasTotalTime(sample: HistoricalCalculation) {
  const totalTime = numberOrZero(sample.inputSnapshot.totalTime);

  return totalTime > 0 && totalTime >= (getField("totalTime").min ?? 0);
}

function createAdjustment(
  id: string,
  label: string,
  multiplier: number,
  base: Money,
): PricingAdjustment | undefined {
  if (multiplier === 1) {
    return undefined;
  }

  return {
    id,
    label,
    multiplier,
    amount: multiplyMoney(
      base,
      multiplier - 1,
    ),
  };
}

function calculateLabor(
  input: CrochetInput,
  referenceLaborUnit: Money,
): {
  baseLabor: Money;
  labor: Money;
  adjustments: PricingAdjustment[];
  complexityScore: number;
  effortMultiplier: number;
} {
  const complexityScore = input.complexity;
  const effortMultiplier = getLinearMultiplier(
    "complexity",
    complexityScore,
  );
  const baseLabor = multiplyMoney(
    referenceLaborUnit,
    effortMultiplier,
  );

  const adjustments: PricingAdjustment[] =
    [];

  const sizeMultiplier = getOptionalLinearMultiplier(
    "sizeCm",
    input.sizeCm,
  );

  const sizeAdjustment = createAdjustment(
    "size",
    "Tamanho",
    sizeMultiplier,
    baseLabor,
  );

  if (sizeAdjustment) {
    adjustments.push(sizeAdjustment);
  }

  const sizeLabor = multiplyMoney(
    baseLabor,
    sizeMultiplier,
  );


  const designMultiplier = getOptionMultiplier(
    "design",
    input.design,
  );

  const designAdjustment =
    createAdjustment(
      "design",
      "Tipo de desenho",
      designMultiplier,
      sizeLabor,
    );

  if (designAdjustment) {
    adjustments.push(
      designAdjustment,
    );
  }

  const designLabor =
    multiplyMoney(
      sizeLabor,
      designMultiplier,
    );

  const styleMultiplier = getOptionMultiplier(
    "style",
    input.style,
  );

  const styleAdjustment =
    createAdjustment(
      "style",
      "Cores e acabamento",
      styleMultiplier,
      designLabor,
    );

  if (styleAdjustment) {
    adjustments.push(
      styleAdjustment,
    );
  }

  const labor =
    multiplyMoney(
      designLabor,
      styleMultiplier,
    );

  return {
    baseLabor,
    labor,
    adjustments,
    complexityScore,
    effortMultiplier,
  };
}

function calculateFees(
  fees: Fee[] | undefined,
  base: Money,
): {
  total: Money;
  items: PricingFee[];
} {
  if (!fees?.length) {
    return {
      total: 0,
      items: [],
    };
  }

  const items: PricingFee[] =
    fees.map((fee, index) => {
      if (fee.type === "fixed") {
        return {
          label: `Taxa fixa ${index + 1}`,
          type: "fixed",
          amount: toCents(
            numberOrZero(fee.value),
          ),
        };
      }

      const rate =
        numberOrZero(fee.value);

      const amount = Math.round(
        base * (rate / 100),
      );

      return {
        label: `Taxa percentual ${index + 1}`,
        type: "percentage",
        rate,
        amount,
      };
    });

  const total = items.reduce(
    (sum, fee) =>
      addMoney(sum, fee.amount),
    0,
  );

  return {
    total,
    items,
  };
}

export function calculateCrochetPrice(
  input: CrochetInput,
  history?: HistoricalCalculation[],
): PricingResult {
  const laborUnit = estimateLaborUnitValue(
    input,
    history?.filter(hasTotalTime),
    crochetCalculator.contextScoring,
    getEffortUnits,
    getTimeMultiplier,
  );
  const {
    baseLabor,
    labor,
    adjustments,
    complexityScore,
    effortMultiplier,
  } = calculateLabor(input, laborUnit.value);

  const materials = toCents(
    numberOrZero(input.materials),
  );

  const indirectCosts = toCents(
    numberOrZero(
      input.indirectCosts,
    ),
  );

  /*
   * Fees are calculated after labor,
   * materials and indirect costs.
   *
   * Percentage fees therefore apply to
   * the operational cost of the tattoo.
   */
  const operationalCost = addMoney(
    labor,
    materials,
    indirectCosts,
  );

  const fees = calculateFees(
    input.fees,
    operationalCost,
  );

  const subtotal = addMoney(
    operationalCost,
    fees.total,
  );

  /*
   * TattooInput stores the profit margin
   * as a percentage:
   *
   * 30 => 30%
   *
   * calculateMargin expects a fraction:
   *
   * 0.30 => 30%
   */
  const profitMargin = numberOrZero(input.profitMargin);

  const marginMultiplier = getField("profitMargin").multiplier;
  const percentageBase = marginMultiplier?.type === "margin"
    ? marginMultiplier.percentageBase
    : 100;
  const margin = profitMargin / percentageBase;

  /*
   * calculateMargin returns the final price
   * required to preserve the requested margin.
   *
   * Example:
   *
   * cost = R$ 100
   * margin = 30%
   *
   * price = 100 / (1 - 0.30)
   *       = R$ 142.86
   */
  const preTimeTotal = calculateMargin(subtotal, margin);
  const timeMultiplier = getTimeMultiplier(input);
  const total = multiplyMoney(preTimeTotal, timeMultiplier);
  const adjustedSubtotal = multiplyMoney(subtotal, timeMultiplier);
  const adjustedBaseLabor = multiplyMoney(baseLabor, timeMultiplier);
  const adjustedLabor = multiplyMoney(labor, timeMultiplier);
  const adjustedFees = {
    total: multiplyMoney(fees.total, timeMultiplier),
    items: fees.items.map((fee) => ({
      ...fee,
      amount: multiplyMoney(fee.amount, timeMultiplier),
    })),
  };

  const profit = Math.max(0, total - adjustedSubtotal);

  const result: PricingResult = {
    total,
    subtotal: adjustedSubtotal,
    suggestedTotal: total,
    timeMultiplier,
    breakdown: {
      baseLabor: adjustedBaseLabor,
      labor: adjustedLabor,
      complexityScore,
      effortMultiplier,
      referenceHourlyRate: laborUnit.value,
      referenceLaborUnit: laborUnit.value,
      referenceLaborUnitKind: "base",
      referenceRateSource: laborUnit.source,
      referenceRateSamples: laborUnit.sampleCount,
      materials: multiplyMoney(materials, timeMultiplier),
      indirectCosts: multiplyMoney(indirectCosts, timeMultiplier),
      fees: {
        total: adjustedFees.total,
        items: adjustedFees.items,
      },
      profit,
      adjustments: adjustments.map((adjustment) => ({
        ...adjustment,
        amount: multiplyMoney(adjustment.amount, timeMultiplier),
      })),
    },
  };

  return history === undefined
    ? result
    : applyContextScore(
        result,
        input,
        history,
        crochetCalculator.contextScoring,
      );
}
