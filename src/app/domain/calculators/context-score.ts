import type {
  ContextScore,
  ContextScoringConfig,
  HistoricalCalculation,
  PricingInput,
  PricingResult,
} from "./types";

function isPresent(value: unknown) {
  return value !== undefined && value !== null && value !== "";
}

function getFeatureValue(
  input: PricingInput,
  field: ContextScoringConfig["fields"][number],
): number | undefined {
  const value = input[field.id];

  if (field.type === "number") {
    return typeof value === "number" && Number.isFinite(value)
      ? value
      : undefined;
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const score = field.categoryScores?.[value];
  return typeof score === "number" && Number.isFinite(score)
    ? score
    : undefined;
}

function normalizeProjectScores(
  inputs: PricingInput[],
  config: ContextScoringConfig,
): number[] {
  const normalizedFields = config.fields.map((field) => {
    const values = inputs.map((input) => getFeatureValue(input, field));
    const presentValues = values.filter(
      (value): value is number => value !== undefined,
    );
    const mean = presentValues.length > 0
      ? presentValues.reduce((sum, value) => sum + value, 0) /
        presentValues.length
      : 0;
    const variance = presentValues.length > 0
      ? presentValues.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
        presentValues.length
      : 0;
    const standardDeviation = Math.sqrt(variance);

    return {
      field,
      values,
      mean,
      standardDeviation,
    };
  });

  const totalWeight = normalizedFields.reduce(
    (sum, item) => sum + item.field.weight,
    0,
  );

  if (totalWeight <= 0) {
    return inputs.map(() => 0);
  }

  return inputs.map((_, projectIndex) =>
    normalizedFields.reduce((score, item) => {
      const value = item.values[projectIndex];
      // Missing optional attributes contribute the cohort average (z = 0).
      const zScore = value === undefined || item.standardDeviation === 0
        ? 0
        : (value - item.mean) / item.standardDeviation;

      return score + zScore * item.field.weight / totalWeight;
    }, 0),
  );
}

function unavailableScore(
  reason: Extract<ContextScore, { status: "unavailable" }>["reason"],
  basePrice: number,
  peerCount = 0,
): ContextScore {
  return {
    status: "unavailable",
    reason,
    peerCount,
    basePrice,
  };
}

function getHistoricalPrice(sample: HistoricalCalculation) {
  return sample.observedPrice ?? sample.suggestedTotal;
}

export type ScoredHistoricalCalculation = HistoricalCalculation & {
  distance: number;
  price: number;
};

export function getScoredHistory(
  input: object,
  history: HistoricalCalculation[],
  config: ContextScoringConfig,
): ScoredHistoricalCalculation[] {
  const currentInput = input as PricingInput;
  const compatibleHistory = history.filter((sample) => {
    const price = getHistoricalPrice(sample);
    return sample.currency === config.currency &&
      sample.calculatorVersion === config.calculatorVersion &&
      typeof price === "number" &&
      Number.isFinite(price) &&
      price >= 0;
  });

  const projects = [
    ...compatibleHistory.map((sample) => sample.inputSnapshot),
    currentInput,
  ];
  const scores = normalizeProjectScores(projects, config);
  const currentScore = scores[scores.length - 1];

  return compatibleHistory
    .map((sample, index) => ({
      ...sample,
      score: scores[index],
      price: getHistoricalPrice(sample)!,
    }))
    .map((sample) => ({
      ...sample,
      distance: Math.abs(sample.score - currentScore),
    }))
    .sort((left, right) => left.distance - right.distance);
}

export function prioritizeHistoricalPrices<T extends {
  distance: number;
  priceSource?: HistoricalCalculation["priceSource"];
}>(samples: T[], minimumManualSamples: number): T[] {
  const manualSamples = samples.filter(
    (sample) => sample.priceSource !== "calculator",
  );

  if (manualSamples.length >= minimumManualSamples) {
    return manualSamples;
  }

  const calculatorSamples = samples.filter(
    (sample) => sample.priceSource === "calculator",
  );
  const calculatorSamplesNeeded = Math.max(
    0,
    minimumManualSamples - manualSamples.length,
  );

  return [
    ...manualSamples,
    ...calculatorSamples.slice(0, calculatorSamplesNeeded),
  ].sort((left, right) => left.distance - right.distance);
}

export function applyContextScore(
  result: PricingResult,
  input: object,
  history: HistoricalCalculation[],
  config: ContextScoringConfig,
): PricingResult {
  const currentInput = input as PricingInput;
  const basePrice = result.suggestedTotal;
  const hasComparableInput = config.fields.some((field) =>
    isPresent(currentInput[field.id]),
  );

  if (!hasComparableInput) {
    return {
      ...result,
      contextScore: unavailableScore(
        "no-comparable-attributes",
        basePrice,
      ),
    };
  }

  const scoredHistory = getScoredHistory(input, history, config);
  const currentScore = normalizeProjectScores(
    [...scoredHistory.map((sample) => sample.inputSnapshot), currentInput],
    config,
  ).at(-1) ?? 0;
  const matchingPeers = scoredHistory
    .filter((peer) => peer.distance <= config.maximumDistance)
    .sort((left, right) => left.distance - right.distance);
  const peers = prioritizeHistoricalPrices(
    matchingPeers,
    config.minimumPeers,
  ).slice(0, config.maximumPeers);

  if (peers.length === 0) {
    return {
      ...result,
      contextScore: unavailableScore("no-neighbors", basePrice),
    };
  }

  if (peers.length < config.minimumPeers) {
    return {
      ...result,
      contextScore: unavailableScore(
        "insufficient-peers",
        basePrice,
        peers.length,
      ),
    };
  }

  // The score distance is measured in cohort-standardized composite-score units.
  const distanceSmoothing = config.distanceSmoothing ?? 0.1;
  const weightedPriceTotal = peers.reduce((sum, peer) => {
    const weight = 1 / (peer.distance + distanceSmoothing);
    return sum + peer.price * weight;
  }, 0);
  const totalWeight = peers.reduce((sum, peer) => {
    return sum + 1 / (peer.distance + distanceSmoothing);
  }, 0);
  const meanPrice = weightedPriceTotal / totalWeight;
  const unweightedMean = peers.reduce((sum, peer) => sum + peer.price, 0) /
    peers.length;
  const variance = peers.reduce(
    (sum, peer) => sum + (peer.price - unweightedMean) ** 2,
    0,
  ) / peers.length;
  const standardDeviation = Math.sqrt(variance);

  const suggestedPrice = Math.max(
    result.subtotal,
    Math.round(
      basePrice + config.calibrationFactor * (meanPrice - basePrice),
    ),
  );
  const contextScore: ContextScore = {
    status: "available",
    score: currentScore,
    meanPrice: Math.round(meanPrice),
    standardDeviation,
    peerCount: peers.length,
    basePrice,
    suggestedPrice,
  };

  return {
    ...result,
    total: suggestedPrice,
    suggestedTotal: suggestedPrice,
    breakdown: {
      ...result.breakdown,
      profit: Math.max(0, suggestedPrice - result.subtotal),
    },
    contextScore,
  };
}
