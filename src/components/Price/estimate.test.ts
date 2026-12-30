import { describe, expect, it } from "vitest";

import { crochetCalculator } from "@/domain/calculators/crochet";
import { tattooCalculator } from "@/domain/calculators/tattoo";

import { estimatePrice, getSumRows, readSavedInput } from "./estimate";

const answers = { complexity: 5, totalTime: 4.75 };

function price(extra: Record<string, unknown> = {}) {
  const estimate = estimatePrice(crochetCalculator, { ...answers, ...extra }, []);

  if (estimate.status !== "ready") {
    throw new Error(estimate.status);
  }

  return estimate;
}

describe("estimatePrice", () => {
  it("diz o que falta responder", () => {
    expect(estimatePrice(crochetCalculator, { totalTime: 0 })).toEqual({
      status: "missing",
      fieldIds: ["complexity", "totalTime"],
    });
  });

  it("calcula com o essencial e ignora opcionais vazios", () => {
    const { result, values } = price({ materials: "", design: "", fees: [{ type: "fixed", value: "" }] });

    expect(result.total).toBe(10325);
    expect(values).toEqual(answers);
  });

  it("aceita números digitados como texto", () => {
    expect(price({ materials: "30" }).values.materials).toBe(30);
  });

  it.each([
    [{ fees: [{ type: "percentage", value: "101" }] }, /taxa/],
    [{ profitMargin: "100" }, /menor que 100/],
    [{ materials: "-1" }, /maior ou igual a 0/],
  ])("explica um valor inválido: %j", (extra, message) => {
    expect(
      estimatePrice(crochetCalculator, { ...answers, ...extra }),
    ).toEqual({ status: "invalid", message: expect.stringMatching(message) });
  });
});

describe("getSumRows", () => {
  it("soma o preço inteiro, sem linhas zeradas", () => {
    const { result } = price({
      materials: "30",
      sizeCm: "20",
      design: "original",
      style: "fantasy",
      fees: [{ type: "percentage", value: "5" }],
      profitMargin: "20",
    });
    const rows = getSumRows(crochetCalculator, result);
    const sum = rows.reduce((total, row) => total + row.amount, 0);

    // Each row is rounded on its own.
    expect(Math.abs(sum - result.total)).toBeLessThanOrEqual(rows.length);
    expect(rows.map((row) => row.label)).toContain("Tipo de projeto");
    expect(getSumRows(crochetCalculator, price().result)).toHaveLength(1);
  });
});

describe("readSavedInput", () => {
  it("devolve à tela o que foi guardado, com o mesmo preço", () => {
    const saved = price({
      materials: "30",
      style: "fantasy",
      fees: [{ type: "fixed", value: "2.5" }],
    });
    const again = estimatePrice(
      crochetCalculator,
      readSavedInput(crochetCalculator, saved.values),
      [],
    );

    expect(again).toEqual(saved);
  });

  it("funciona com sessões de tatuagem", () => {
    const input = { complexity: 3, sessions: 2, hoursPerSession: 1.5 };

    expect(readSavedInput(tattooCalculator, input)).toEqual(input);
  });
});
