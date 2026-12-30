import {
  Amount,
  DurationStepper,
  Stepper,
} from "@/components/DurationStepper/DurationStepper";
import type { WorkTimeConfig } from "@/domain/calculators/types";

import type { Answers } from "./estimate";

type WorkTimeFieldsProps = {
  config: WorkTimeConfig;
  answers: Answers;
  onChange: (values: Answers) => void;
};

export function WorkTimeFields({
  config,
  answers,
  onChange,
}: WorkTimeFieldsProps) {
  if (config.type === "total") {
    // The value is stored in hours and shown in whole minutes.
    const total = Math.round(Number(answers[config.hoursField] ?? 0) * 60);

    return (
      <DurationStepper
        minutes={total}
        step={15}
        onChange={(minutes) => onChange({ [config.hoursField]: minutes / 60 })}
      />
    );
  }

  const sessions = Number(answers[config.sessionsField] ?? 0);
  const hours = Number(answers[config.hoursPerSessionField] ?? 0);
  const changeSessions = (value: number) =>
    onChange({ [config.sessionsField]: value });
  const changeHours = (value: number) =>
    onChange({ [config.hoursPerSessionField]: value });

  return (
    <>
      <Stepper
        value={sessions}
        step={1}
        name="uma sessão"
        onChange={changeSessions}
      >
        <Amount
          label="Sessões"
          unit={sessions === 1 ? "sessão" : "sessões"}
          value={sessions}
          onChange={(value) => changeSessions(Math.floor(value))}
        />
      </Stepper>
      <Stepper
        value={hours}
        step={0.5}
        name="meia hora por sessão"
        onChange={changeHours}
      >
        <Amount
          label="Horas por sessão"
          unit="h em cada"
          step={0.5}
          value={hours}
          onChange={changeHours}
        />
      </Stepper>
    </>
  );
}
