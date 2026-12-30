import styles from "./price.module.css";

const LEVELS = [
  "Bem simples",
  "Simples",
  "Simples",
  "Tranquilo",
  "No meio",
  "Um pouco",
  "Trabalhoso",
  "Trabalhoso",
  "Muito trabalhoso",
  "O mais difícil",
];

type ComplexityFieldProps = {
  value?: number;
  onChange: (value: number) => void;
};

/** How hard the work was, from 1 to 10, in balls of yarn. */
export function ComplexityField({ value = 0, onChange }: ComplexityFieldProps) {
  return (
    <fieldset className={styles.complexity}>
      <legend>
        <span>Deu trabalho?</span>
        <span className={styles.level} aria-live="polite">
          {LEVELS[value - 1]}
        </span>
      </legend>
      {LEVELS.map((name, index) => (
        <label key={index}>
          <input
            type="radio"
            name="complexity"
            aria-label={`${index + 1} de 10: ${name}`}
            checked={value === index + 1}
            onChange={() => onChange(index + 1)}
          />
          <svg
            viewBox="0 0 34 34"
            aria-hidden="true"
            className={index < value ? styles.ballOn : styles.ball}
          >
            <circle cx="17" cy="17" r="14" />
            <path d="M6 12C14 10 22 15 28 24M10 6C18 8 26 14 30 20M4 19C12 17 19 22 23 29" />
          </svg>
        </label>
      ))}
    </fieldset>
  );
}
