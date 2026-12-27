import { describe, expect, it } from "vitest";

import { applyContextScore } from "./context-score";
import { calculateCrochetPrice } from "./crochet/calculator";
import { calculateTattooPrice } from "./tattoo/calculator";
import type {
  ContextScoringConfig,
  HistoricalCalculation,
  PricingResult,
} from "./types";

const config: ContextScoringConfig = {
  calculatorVersion: 1,
  currency: "BRL",
  fields: [
    { id: "sizeCm", type: "number", weight: 1 },
    {
      id: "bodyPart",
      type: "category",
      weight: 1,
      categoryScores: { thigh: 1, arm: 1.25 },
    },
  ],
  maximumDistance: 0.45,
  maximumPeers: 10,
  minimumPeers: 3,
  calibrationFactor: 0.25,
};

function createResult(suggestedTotal: number): PricingResult {
  return {
    total: suggestedTotal,
    subtotal: 0,
    suggestedTotal,
    breakdown: {
      baseLabor: 0,
      labor: 0,
      complexityScore: 1,
      effortMultiplier: 1,
      referenceHourlyRate: 5000,
      materials: 0,
      indirectCosts: 0,
      fees: { total: 0, items: [] },
      profit: suggestedTotal,
      adjustments: [],
    },
  };
}

function createHistory(prices: number[]): HistoricalCalculation[] {
  return prices.map((suggestedTotal) => ({
    inputSnapshot: { sizeCm: 20, bodyPart: "thigh" },
    suggestedTotal,
    currency: "BRL",
    calculatorVersion: 1,
  }));
}

// History sets the labor rate (weighted median of the peers' rates), so the
// base price already lands on the median peer price. With calibrationFactor 0
// the context score reports the peer mean without moving the price again.
function expectPriceFromHistory(result: PricingResult, peerPrice: number) {
  expect(result.breakdown.referenceRateSource).toBe("history");
  expect(result.breakdown.referenceRateSamples).toBe(3);
  // The rate is rounded to whole cents before the multipliers are applied.
  expect(Math.abs(result.total - peerPrice)).toBeLessThanOrEqual(10);
  expect(result.contextScore).toMatchObject({
    status: "available",
    score: 0,
    basePrice: result.total,
    meanPrice: peerPrice,
    suggestedPrice: result.total,
  });
}

describe("context score", () => {
  it("calibrates the suggested price toward the peer mean", () => {
    const result = applyContextScore(
      createResult(22000),
      { sizeCm: 20, bodyPart: "thigh" },
      createHistory([18000, 20000, 22000]),
      config,
    );

    expect(result.contextScore).toEqual({
      status: "available",
      // Identical attributes put every project at the cohort mean.
      score: 0,
      meanPrice: 20000,
      standardDeviation: Math.sqrt(8_000_000 / 3),
      peerCount: 3,
      basePrice: 22000,
      suggestedPrice: 21500,
    });
    expect(result.total).toBe(21500);
  });

  it.each([
    { basePrice: 20000, expectedPrice: 20000 },
    { basePrice: 18000, expectedPrice: 18500 },
  ])(
    "suggests $expectedPrice when the base price is $basePrice cents",
    ({ basePrice, expectedPrice }) => {
      const result = applyContextScore(
        createResult(basePrice),
        { sizeCm: 20, bodyPart: "thigh" },
        createHistory([18000, 20000, 22000]),
        config,
      );

      expect(result.contextScore).toMatchObject({
        status: "available",
        score: 0,
        suggestedPrice: expectedPrice,
      });
    },
  );

  it("reselects peers when a categorical attribute changes", () => {
    const history = [
      ...createHistory([18000, 20000, 22000]),
      ...[20000, 22000, 24000].map((suggestedTotal) => ({
        inputSnapshot: { sizeCm: 20, bodyPart: "arm" },
        suggestedTotal,
        currency: "BRL",
        calculatorVersion: 1,
      })),
    ];

    const result = applyContextScore(
      createResult(26000),
      { sizeCm: 20, bodyPart: "arm" },
      history,
      config,
    );

    expect(result.contextScore).toMatchObject({
      status: "available",
      score: expect.closeTo(Math.sqrt(3) / 4, 10),
      meanPrice: 22000,
      peerCount: 3,
      suggestedPrice: 25000,
    });
  });

  it("does not calibrate when there are too few peers", () => {
    const baseResult = createResult(22000);
    const result = applyContextScore(
      baseResult,
      { sizeCm: 20, bodyPart: "thigh" },
      createHistory([18000, 20000]),
      config,
    );

    expect(result.contextScore).toMatchObject({
      status: "unavailable",
      reason: "insufficient-peers",
      peerCount: 2,
    });
    expect(result.total).toBe(baseResult.total);
  });

  it("still calibrates when peer prices have zero variance", () => {
    const result = applyContextScore(
      createResult(22000),
      { sizeCm: 20, bodyPart: "thigh" },
      createHistory([20000, 20000, 20000]),
      config,
    );

    expect(result.contextScore).toMatchObject({
      status: "available",
      score: 0,
      meanPrice: 20000,
      standardDeviation: 0,
      peerCount: 3,
      suggestedPrice: 21500,
    });
    expect(result.total).toBe(21500);
  });

  it("ignores samples with an incompatible version or currency", () => {
    const history = [
      ...createHistory([18000, 20000]),
      {
        ...createHistory([22000])[0],
        currency: "USD",
      },
      {
        ...createHistory([22000])[0],
        calculatorVersion: 2,
      },
    ];

    const result = applyContextScore(
      createResult(22000),
      { sizeCm: 20, bodyPart: "thigh" },
      history,
      config,
    );

    expect(result.contextScore).toMatchObject({
      status: "unavailable",
      reason: "insufficient-peers",
      peerCount: 2,
    });
  });

  it("applies context scoring to tattoo prices", () => {
    const input = {
      sizeCm: 20,
      complexity: 3,
      bodyPart: "thigh",
      design: "original" as const,
      style: "black" as const,
      sessions: 2,
      hoursPerSession: 1,
      profitMargin: 20,
    };
    const starterPrice = calculateTattooPrice(input).suggestedTotal;
    const history = [starterPrice - 4000, starterPrice - 2000, starterPrice].map(
      (suggestedTotal) => ({
        inputSnapshot: input,
        suggestedTotal,
        currency: "BRL",
        calculatorVersion: 1,
      }),
    );

    const result = calculateTattooPrice(input, history);

    expectPriceFromHistory(result, starterPrice - 2000);
  });

  it("applies context scoring to crochet prices", () => {
    const input = {
      sizeCm: 20,
      complexity: 3,
      design: "original" as const,
      style: "basic" as const,
      totalTime: 5,
      profitMargin: 20,
    };
    const starterPrice = calculateCrochetPrice(input).suggestedTotal;
    const history = [starterPrice - 4000, starterPrice - 2000, starterPrice].map(
      (suggestedTotal) => ({
        inputSnapshot: input,
        suggestedTotal,
        currency: "BRL",
        calculatorVersion: 1,
      }),
    );

    const result = calculateCrochetPrice(input, history);

    expectPriceFromHistory(result, starterPrice - 2000);
  });
});
