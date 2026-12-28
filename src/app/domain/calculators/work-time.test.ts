import { describe, expect, it } from "vitest";

import { calculators } from ".";
import { createCalculatorSchema } from "./schema";
import { formatDuration, getWorkTimeValues, parseDuration } from "./work-time";

const total = { type: "total", hoursField: "totalTime" } as const;
const perSession = {
  type: "sessions",
  sessionsField: "sessions",
  hoursPerSessionField: "hoursPerSession",
} as const;

describe("getWorkTimeValues", () => {
  it("adds the sessions up and converts them to hours", () => {
    expect(
      getWorkTimeValues(total, [{ seconds: 2700 }, { seconds: 4500 }]),
    ).toEqual({ totalTime: 2 });
  });

  it("rounds the total, not each session, to whole minutes", () => {
    expect(
      getWorkTimeValues(total, [{ seconds: 80 }, { seconds: 80 }]),
    ).toEqual({ totalTime: 3 / 60 });
  });

  it("averages the sessions to the nearest half hour", () => {
    expect(
      getWorkTimeValues(perSession, [{ seconds: 7200 }, { seconds: 4000 }]),
    ).toEqual({ sessions: 2, hoursPerSession: 1.5 });
  });

  it("returns no values without sessions", () => {
    expect(getWorkTimeValues(perSession, [])).toEqual({});
  });

  it.each(calculators.map((calculator) => [calculator.id, calculator] as const))(
    "gives %s values that its form accepts, even for one second",
    (_id, calculator) => {
      const values = getWorkTimeValues(calculator.workTime!, [{ seconds: 1 }]);
      const fields = calculator.fields.filter((field) => field.id in values);

      expect(fields).toHaveLength(Object.keys(values).length);
      expect(createCalculatorSchema(fields).safeParse(values).success).toBe(true);
    },
  );
});

describe("parseDuration", () => {
  it.each([
    ["1", "30", 5400],
    ["", "45", 2700],
    ["2", "", 7200],
    ["0", "90", 5400],
    ["24", "0", 86400],
    ["24", "1", null],
    ["", "", null],
    ["0", "0", null],
    ["-1", "90", null],
    ["1.5", "0", null],
    ["x", "10", null],
  ])("reads %j hours and %j minutes as %j", (hours, minutes, expected) => {
    expect(parseDuration(hours, minutes)).toBe(expected);
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0 min"],
    [20, "1 min"],
    [2700, "45 min"],
    [3600, "1 h"],
    [5400, "1 h 30 min"],
    [3599, "1 h"],
  ])("formats %i seconds as %s", (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});
