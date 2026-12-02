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
  TattooInput,
} from "./types";
import { tattooCalculator } from "./config";

function getField(fieldId: string) {
  const field = tattooCalculator.fields.find(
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

function getEffortHours(input: PricingInput) {
  const tattooInput = input as TattooInput;
  const totalHours = numberOrZero(tattooInput.sessions) *
    numberOrZero(tattooInput.hoursPerSession);
  const complexity = getLinearMultiplier(
    "complexity",
    numberOrZero(tattooInput.complexity),
  );
  const size = getOptionalLinearMultiplier("sizeCm", tattooInput.sizeCm);
  const bodyPart = getOptionMultiplier("bodyPart", tattooInput.bodyPart);
  const design = getOptionMultiplier("design", tattooInput.design);
  const style = getOptionMultiplier("style", tattooInput.style);

  return totalHours * complexity * size * bodyPart * design * style;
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
  input: TattooInput,
  referenceHourlyRate: Money,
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
  const sessions = numberOrZero(
    input.sessions,
  );

  const hoursPerSession =
    numberOrZero(
      input.hoursPerSession,
    );

  const totalHours =
    sessions * hoursPerSession;

  const baseLabor = multiplyMoney(
    referenceHourlyRate * totalHours,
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

  const bodyPartMultiplier = getOptionMultiplier(
    "bodyPart",
    input.bodyPart,
  );

  const bodyPartAdjustment =
    createAdjustment(
      "body-part",
      "Complexidade da parte do corpo",
      bodyPartMultiplier,
      sizeLabor,
    );

  if (bodyPartAdjustment) {
    adjustments.push(
      bodyPartAdjustment,
    );
  }

  const bodyPartLabor =
    multiplyMoney(
      sizeLabor,
      bodyPartMultiplier,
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
      bodyPartLabor,
    );

  if (designAdjustment) {
    adjustments.push(
      designAdjustment,
    );
  }

  const designLabor =
    multiplyMoney(
      bodyPartLabor,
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

export function calculateTattooPrice(
  input: TattooInput,
  history?: HistoricalCalculation[],
): PricingResult {
  const hourlyRate = estimateLaborUnitValue(
    input,
    history,
    tattooCalculator.contextScoring,
    getEffortHours,
  );
  const {
    baseLabor,
    labor,
    adjustments,
    complexityScore,
    effortMultiplier,
  } = calculateLabor(input, hourlyRate.value);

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
  const total = calculateMargin(subtotal, margin);

  const profit = Math.max(0, total - subtotal);

  const result: PricingResult = {
    total,
    subtotal,
    suggestedTotal: total,
    breakdown: {
      baseLabor,
      labor,
      complexityScore,
      effortMultiplier,
      referenceHourlyRate: hourlyRate.value,
      referenceLaborUnit: hourlyRate.value,
      referenceLaborUnitKind: "hour",
      referenceRateSource: hourlyRate.source,
      referenceRateSamples: hourlyRate.sampleCount,
      materials,
      indirectCosts,
      fees: {
        total: fees.total,
        items: fees.items,
      },
      profit,
      adjustments,
    },
  };

  return history === undefined
    ? result
    : applyContextScore(
        result,
        input,
        history,
        tattooCalculator.contextScoring,
      );
}
