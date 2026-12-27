import {
  describe,
  expect,
  it,
} from "vitest";

import {
  calculateCrochetPrice,
} from "./calculator";
import type { PricingInput } from "../types";

describe("Crochet Calculator", () => {
  it("increases the whole price by 0.1 for each hour", () => {
    const result = calculateCrochetPrice({
      complexity: 3,
      totalTime: 2,
      materials: 100,
    });

    // (5000 x 1.2 complexity + 10000 materials) x 1.2 time
    expect(result.timeMultiplier).toBe(1.2);
    expect(result.breakdown.baseLabor).toBe(7200);
    expect(result.breakdown.labor).toBe(7200);
    expect(result.breakdown.materials).toBe(12000);
    expect(result.breakdown.adjustments).toEqual([]);
    expect(result.total).toBe(19200);
  });

  it("applies size, design, and style multipliers in sequence", () => {
    const result = calculateCrochetPrice({
      complexity: 1,
      totalTime: 2,
      sizeCm: 11,
      design: "original",
      style: "fantasy",
    });

    // Each amount already includes the 1.2 time multiplier.
    expect(result.breakdown.labor).toBe(15524);
    expect(result.breakdown.adjustments).toEqual([
      {
        id: "size",
        label: "Tamanho",
        multiplier: 1.5,
        amount: 3000,
      },
      {
        id: "design",
        label: "Tipo de desenho",
        multiplier: 1.5,
        amount: 4500,
      },
      {
        id: "style",
        label: "Cores e acabamento",
        multiplier: 1.15,
        amount: 2024,
      },
    ]);
  });

  it("adds direct costs and fixed and percentage fees", () => {
    const result = calculateCrochetPrice({
      complexity: 1,
      totalTime: 1,
      materials: 100,
      indirectCosts: 20,
      fees: [
        { type: "fixed", value: 10 },
        { type: "percentage", value: 10 },
      ],
    });

    // (17000 operational cost + 2700 fees) x 1.1 time
    expect(result.breakdown.fees).toEqual({
      total: 2970,
      items: [
        {
          label: "Taxa fixa 1",
          type: "fixed",
          amount: 1100,
        },
        {
          label: "Taxa percentual 2",
          type: "percentage",
          rate: 10,
          amount: 1870,
        },
      ],
    });
    expect(result.subtotal).toBe(21670);
    expect(result.total).toBe(21670);
  });

  it("applies the configured profit margin to the subtotal", () => {
    const result = calculateCrochetPrice({
      complexity: 1,
      totalTime: 1,
      materials: 100,
      profitMargin: 30,
    });

    // 15000 / (1 - 0.3) = 21429, then x 1.1 time
    expect(result.subtotal).toBe(16500);
    expect(result.total).toBe(23572);
    expect(result.breakdown.profit).toBe(7072);
  });

  it("uses neutral multipliers when optional criteria are absent", () => {
    const result = calculateCrochetPrice({
      complexity: 1,
      totalTime: 1,
    });

    expect(result.breakdown.adjustments).toEqual([]);
    expect(result.breakdown.effortMultiplier).toBe(1);
    expect(result.total).toBe(5500);
  });

  it("ignores older projects without total time when reading the history", () => {
    const input = { complexity: 3, totalTime: 2 };
    const createSample = (inputSnapshot: PricingInput) => ({
      inputSnapshot,
      observedPrice: 20000,
      priceSource: "manual" as const,
      currency: "BRL",
      calculatorVersion: 1,
    });
    const history = [
      createSample(input),
      createSample(input),
      createSample(input),
      createSample({ complexity: 3 }),
    ];

    const result = calculateCrochetPrice(input, history);

    expect(result.breakdown.referenceRateSource).toBe("history");
    expect(result.breakdown.referenceRateSamples).toBe(3);
    expect(result.total).toBe(20000);
  });

  it("rejects complexity outside the configured range", () => {
    expect(() =>
      calculateCrochetPrice({
        complexity: 11,
      }),
    ).toThrow("Complexity must be between 1 and 10.");
  });
});
