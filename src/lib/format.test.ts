import { describe, expect, it } from "vitest";

import { formatMoney, parseMoney } from "./format";

describe("parseMoney", () => {
  it.each([
    ["120", 12000],
    ["103,25", 10325],
    ["103.25", 10325],
    ["103.5", 10350],
    ["1.234", 123400],
    ["1.234,5", 123450],
    [formatMoney(123456), 123456],
  ])("lê %s", (text, cents) => {
    expect(parseMoney(text)).toBe(cents);
  });

  it.each(["", "R$ ", "abc", "0", "1,2,3"])("recusa %j", (text) => {
    expect(parseMoney(text)).toBeNull();
  });
});
