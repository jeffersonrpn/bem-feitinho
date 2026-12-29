import type { WorkTimeConfig } from "@/domain/calculators/types";

import type { Answers } from "./estimate";
import styles from "./price.module.css";

type WorkTimeFieldsProps = {
  config: WorkTimeConfig;
  answers: Answers;
  onChange: (values: Answers) => void;
};

const MINUTES_PER_TAP = 15;

/** The number typed in a field, or zero while it is empty or not valid. */
function readNumber(text: string) {
  const value = Number(text);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

type StepperProps = {
  value: number;
  step: number;
  name: string;
  onChange: (value: number) => void;
  children: React.ReactNode;
};

function Stepper({ value, step, name, onChange, children }: StepperProps) {
  return (
    <div className={styles.stepper}>
      <button
        type="button"
        aria-label={`Tirar ${name}`}
        disabled={value <= 0}
        onClick={() => onChange(Math.max(0, value - step))}
      >
        −
      </button>
      <div className={styles.stepperValue}>{children}</div>
      <button
        type="button"
        aria-label={`Somar ${name}`}
        onClick={() => onChange(value + step)}
      >
        +
      </button>
    </div>
  );
}

type AmountProps = {
  label: string;
  unit: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
};

function Amount({ label, unit, value, step = 1, onChange }: AmountProps) {
  const text = String(value);

  return (
    <label>
      <input
        type="number"
        inputMode={step < 1 ? "decimal" : "numeric"}
        min={0}
        step={step}
        aria-label={label}
        value={text}
        style={{ width: `${Math.max(1, text.length) + 0.5}ch` }}
        onFocus={(event) => event.target.select()}
        onChange={(event) => onChange(readNumber(event.target.value))}
      />
      {unit}
    </label>
  );
}

export function WorkTimeFields({
  config,
  answers,
  onChange,
}: WorkTimeFieldsProps) {
  if (config.type === "total") {
    // The value is stored in hours and shown in whole minutes.
    const total = Math.round(Number(answers[config.hoursField] ?? 0) * 60);
    const hours = Math.floor(total / 60);
    const minutes = total % 60;
    const change = (value: number) =>
      onChange({ [config.hoursField]: Math.round(value) / 60 });

    return (
      <Stepper
        value={total}
        step={MINUTES_PER_TAP}
        name={`${MINUTES_PER_TAP} minutos`}
        onChange={change}
      >
        <Amount
          label="Horas"
          unit="h"
          value={hours}
          onChange={(value) => change(Math.floor(value) * 60 + minutes)}
        />
        <Amount
          label="Minutos"
          unit="min"
          value={minutes}
          onChange={(value) => change(hours * 60 + value)}
        />
      </Stepper>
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
