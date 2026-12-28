import { describe, expect, it } from "vitest";

import { toDeviceName } from "./device-name";

describe("toDeviceName", () => {
  it.each([
    ["Manta azul", "Manta azul"],
    ["Crochê do João 🧶", "Croche do Joao"],
    ['Bolsa "da" \\ Ana', "Bolsa da Ana"],
    ["  duas\n linhas ", "duas linhas"],
    ["🧶🧶", "Projeto"],
    ["a".repeat(120), "a".repeat(30)],
    [`${"a".repeat(29)} b`, "a".repeat(29)],
  ])("turns %j into %j", (name, expected) => {
    expect(toDeviceName(name)).toBe(expected);
  });
});
