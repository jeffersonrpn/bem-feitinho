import type { WorkTimeConfig } from "./types";

/** A work session timed by the assistant device. */
export type WorkSession = {
  id: string;
  seconds: number;
  endedAt: string;
};

export function formatDuration(seconds: number) {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

/** Converts timed sessions into the values of the calculator's time fields. */
export function getWorkTimeValues(
  config: WorkTimeConfig,
  sessions: Pick<WorkSession, "seconds">[],
): Record<string, number> {
  if (sessions.length === 0) {
    return {};
  }

  const totalSeconds = sessions.reduce(
    (total, session) => total + session.seconds,
    0,
  );

  if (config.type === "total") {
    // The field is shown in whole minutes and stored in hours.
    return {
      [config.hoursField]: Math.max(1, Math.round(totalSeconds / 60)) / 60,
    };
  }

  // The field only accepts half-hour steps, starting at half an hour.
  const averageHours = totalSeconds / sessions.length / 3600;

  return {
    [config.sessionsField]: sessions.length,
    [config.hoursPerSessionField]: Math.max(
      0.5,
      Math.round(averageHours * 2) / 2,
    ),
  };
}
