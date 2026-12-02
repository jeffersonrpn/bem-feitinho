import type {
  ContextScoringConfig,
  HistoricalCalculation,
  Money,
  PricingInput,
} from "./types";
import { getScoredHistory } from "./context-score";
import { numberOrZero, toCents } from "./engine";

export const STARTER_LABOR_UNIT = 50;

type RateSample = {
  rate: number;
  weight: number;
};

export type LaborUnitEstimate = {
  value: Money;
  source: "history" | "starter";
  sampleCount: number;
};

function getHistoricalLaborAmount(
  sample: HistoricalCalculation,
  priceMultiplier: number,
) {
  const price = sample.observedPrice ?? sample.suggestedTotal;
  if (price === undefined || !Number.isFinite(price) || priceMultiplier <= 0) {
    return undefined;
  }

  const input = sample.inputSnapshot;
  const margin = numberOrZero(input.profitMargin) / 100;
  if (margin < 0 || margin >= 1) {
    return undefined;
  }

  const materials = toCents(numberOrZero(input.materials));
  const indirectCosts = toCents(numberOrZero(input.indirectCosts));
  let fixedFees = 0;
  let percentageFees = 0;

  if (Array.isArray(input.fees)) {
    for (const fee of input.fees) {
      if (
        typeof fee !== "object" ||
        fee === null ||
        !("type" in fee) ||
        !("value" in fee) ||
        typeof fee.value !== "number" ||
        !Number.isFinite(fee.value)
      ) {
        continue;
      }

      if (fee.type === "fixed") {
        fixedFees += toCents(fee.value);
      } else if (fee.type === "percentage") {
        percentageFees += fee.value / 100;
      }
    }
  }

  // Undo the whole-price time factor, margin, and fees before isolating labor.
  const preTimePrice = price / priceMultiplier;
  const operationalCost =
    (preTimePrice * (1 - margin) - fixedFees) / (1 + percentageFees);
  const laborAmount = operationalCost - materials - indirectCosts;

  return Number.isFinite(laborAmount) && laborAmount > 0
    ? laborAmount
    : undefined;
}

function getWeightedMedian(samples: RateSample[]) {
  const ordered = [...samples].sort((left, right) => left.rate - right.rate);
  const totalWeight = ordered.reduce((sum, sample) => sum + sample.weight, 0);
  let cumulativeWeight = 0;

  for (const sample of ordered) {
    cumulativeWeight += sample.weight;
    if (cumulativeWeight >= totalWeight / 2) {
      return sample.rate;
    }
  }

  return ordered.at(-1)?.rate;
}

export function estimateLaborUnitValue(
  input: PricingInput,
  history: HistoricalCalculation[] | undefined,
  config: ContextScoringConfig,
  getEffortUnits: (input: PricingInput) => number,
  getPriceMultiplier: (input: PricingInput) => number = () => 1,
): LaborUnitEstimate {
  const scoredHistory = getScoredHistory(input, history ?? [], config);
  const manualHistory = scoredHistory.filter(
    (sample) => sample.priceSource !== "calculator",
  );
  const selectedHistory = manualHistory.length > 0
    ? manualHistory
    : scoredHistory;
  const selectedSamples = selectedHistory
    .slice(0, config.maximumPeers)
    .flatMap((sample) => {
      let rate: number | undefined;
      if (sample.priceSource === "calculator") {
        rate = sample.referenceLaborUnit;
      } else {
        const multiplier = getPriceMultiplier(sample.inputSnapshot);
        const laborAmount = getHistoricalLaborAmount(sample, multiplier);
        const effortUnits = getEffortUnits(sample.inputSnapshot);
        if (
          laborAmount !== undefined &&
          Number.isFinite(effortUnits) &&
          effortUnits > 0
        ) {
          rate = laborAmount / effortUnits;
        }
      }

      return typeof rate === "number" && Number.isFinite(rate) && rate > 0
        ? [{
            rate,
            weight: 1 / (sample.distance + (config.distanceSmoothing ?? 0.1)),
          }]
        : [];
    });
  const value = getWeightedMedian(selectedSamples);

  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    return {
      value: toCents(STARTER_LABOR_UNIT),
      source: "starter",
      sampleCount: 0,
    };
  }

  return {
    value: Math.round(value),
    source: "history",
    sampleCount: selectedSamples.length,
  };
}
