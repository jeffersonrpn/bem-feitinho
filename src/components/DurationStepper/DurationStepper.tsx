import styles from "./DurationStepper.module.css";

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

export function Stepper({ value, step, name, onChange, children }: StepperProps) {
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
      <div className={styles.value}>{children}</div>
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

export function Amount({ label, unit, value, step = 1, onChange }: AmountProps) {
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

type DurationStepperProps = {
  minutes: number;
  /** Minutes that each tap adds or takes away. */
  step: number;
  onChange: (minutes: number) => void;
};

/** A duration in hours and minutes, to tap or to type. */
export function DurationStepper({
  minutes: total,
  step,
  onChange,
}: DurationStepperProps) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const change = (value: number) => onChange(Math.round(value));

  return (
    <Stepper
      value={total}
      step={step}
      name={`${step} minutos`}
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
