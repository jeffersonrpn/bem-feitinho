import { describe, expect, it } from "vitest";

import { isShownAs, toDeviceName } from "./device-name";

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

describe("isShownAs", () => {
  it.each([
    ["Crochê do João 🧶", "Croche do Joao", true],
    ["Manta de bebê com franjas", "Manta de bebe com f", true],
    // The cut leaves a space at the end, which the device removes.
    ["Manta São João com franjas", "Manta Sao Joao com", true],
    ["Manta de bebê", "Manta de", false],
    ["Manta azul", "Manta verde", false],
  ])("%j shown as %j: %s", (name, shown, expected) => {
    expect(isShownAs(name, shown)).toBe(expected);
  });
});
