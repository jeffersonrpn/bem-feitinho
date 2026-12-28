import type { WorkTimeConfig } from "./types";

/** A work session timed by the assistant device. */
export type WorkSession = {
  id: string;
  seconds: number;
  endedAt: string;
};

export function formatDuration(seconds: number) {
  // A short part still shows as one minute, but an empty total does not.
  const totalMinutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

export const MAX_PART_SECONDS = 86_400;

/** Reads a duration typed as hours and minutes. Null means it is not valid. */
export function parseDuration(hours: string, minutes: string) {
  const parsedHours = Number(hours || 0);
  const parsedMinutes = Number(minutes || 0);
  const seconds = parsedHours * 3600 + parsedMinutes * 60;

  return Number.isInteger(parsedHours) &&
    Number.isInteger(parsedMinutes) &&
    parsedHours >= 0 &&
    parsedMinutes >= 0 &&
    seconds > 0 &&
    seconds <= MAX_PART_SECONDS
    ? seconds
    : null;
}

export type WorkTime = {
  totalSeconds: number;
  partCount: number;
};

/** Converts timed work into the values of the calculator's time fields. */
export function getWorkTimeValues(
  config: WorkTimeConfig,
  { totalSeconds, partCount }: WorkTime,
): Record<string, number> {
  if (partCount === 0) {
    return {};
  }

  if (config.type === "total") {
    // The field is shown in whole minutes and stored in hours.
    return {
      [config.hoursField]: Math.max(1, Math.round(totalSeconds / 60)) / 60,
    };
  }

  // The field only accepts half-hour steps, starting at half an hour.
  const averageHours = totalSeconds / partCount / 3600;

  return {
    [config.sessionsField]: partCount,
    [config.hoursPerSessionField]: Math.max(
      0.5,
      Math.round(averageHours * 2) / 2,
    ),
  };
}

/** The work time that a price was calculated with, if it is known. */
export function getPricedSeconds(
  config: WorkTimeConfig,
  input: Record<string, unknown>,
) {
  const hours = config.type === "total"
    ? Number(input[config.hoursField])
    : Number(input[config.sessionsField]) *
      Number(input[config.hoursPerSessionField]);

  return Number.isFinite(hours) ? Math.round(hours * 3600) : undefined;
}
