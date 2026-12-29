import type { CalculatorField } from "@/domain/calculators/types";

import type { Answers, FeeDraft } from "./estimate";
import styles from "./price.module.css";

/** Money first, because that is what people add most. */
const TYPE_ORDER: CalculatorField["type"][] = [
  "currency",
  "percentage",
  "fee-list",
  "number",
  "select",
];

type ExtraFieldsProps = {
  fields: CalculatorField[];
  answers: Answers;
  onChange: (values: Answers) => void;
  onRemove: (fieldId: string) => void;
};

type FieldProps = {
  field: CalculatorField;
  value: unknown;
  onChange: (value: unknown) => void;
};

function RemoveButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.remove}
      aria-label={`Tirar ${name}`}
      onClick={onClick}
    >
      ×
    </button>
  );
}

function NumberExtra({
  field,
  value,
  onChange,
  onRemove,
}: FieldProps & { onRemove: () => void }) {
  const id = `extra-${field.id}`;
  const unit = { currency: "R$", percentage: "%" }[field.type as string];

  return (
    <div className={styles.extra}>
      <label htmlFor={id}>
        {field.label}
        {unit && ` (${unit})`}
      </label>
      <input
        autoFocus={value === ""}
        id={id}
        type="number"
        inputMode="decimal"
        min={field.min}
        max={field.max}
        step="any"
        value={String(value)}
        onChange={(event) => onChange(event.target.value)}
      />
      <RemoveButton name={field.label} onClick={onRemove} />
    </div>
  );
}

function SelectExtra({
  field,
  value,
  onChange,
  onRemove,
}: FieldProps & { onRemove: () => void }) {
  return (
    <fieldset className={styles.choices}>
      <legend>
        {field.label}
        <RemoveButton name={field.label} onClick={onRemove} />
      </legend>
      {field.options?.map((option) => (
        <label key={option.id} className={styles.choice}>
          <input
            type="radio"
            name={field.id}
            checked={value === option.id}
            onChange={() => onChange(option.id)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function FeesExtra({
  value,
  onChange,
  onRemove,
}: FieldProps & { onRemove: () => void }) {
  const fees = value as FeeDraft[];
  const replace = (index: number, fee: FeeDraft) =>
    onChange(fees.map((item, position) => (position === index ? fee : item)));

  return (
    <>
      {fees.map((fee, index) => {
        const name = fees.length === 1 ? "Taxa" : `Taxa ${index + 1}`;

        return (
          <div key={index} className={styles.extra}>
            <span className={styles.feeName}>
              {name}
              <button
                type="button"
                aria-label={`${name} em ${fee.type === "fixed" ? "reais" : "porcentagem"}. Trocar`}
                onClick={() =>
                  replace(index, {
                    ...fee,
                    type: fee.type === "fixed" ? "percentage" : "fixed",
                  })
                }
              >
                {fee.type === "fixed" ? "R$" : "%"} ⇄
              </button>
            </span>
            <input
              autoFocus={fee.value === ""}
              type="number"
              inputMode="decimal"
              aria-label={name}
              min={0}
              step="any"
              value={fee.value}
              onChange={(event) =>
                replace(index, { ...fee, value: event.target.value })
              }
            />
            <RemoveButton
              name={name}
              onClick={() =>
                fees.length === 1
                  ? onRemove()
                  : onChange(fees.filter((_, position) => position !== index))
              }
            />
          </div>
        );
      })}
    </>
  );
}

/** Optional details. Each one only takes space after the person adds it. */
export function ExtraFields({
  fields,
  answers,
  onChange,
  onRemove,
}: ExtraFieldsProps) {
  const sorted = fields.toSorted(
    (a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type),
  );
  const fees = fields.find((field) => field.type === "fee-list");
  const currentFees = fees && (answers[fees.id] as FeeDraft[] | undefined);
  const newFee: FeeDraft = { type: "percentage", value: "" };

  return (
    <section>
      <h2>Quer somar mais alguma coisa?</h2>
      {sorted
        .filter((field) => field.id in answers)
        .map((field) => {
          const Extra = field.type === "select"
            ? SelectExtra
            : field.type === "fee-list"
              ? FeesExtra
              : NumberExtra;

          return (
            <Extra
              key={field.id}
              field={field}
              value={answers[field.id]}
              onChange={(value) => onChange({ [field.id]: value })}
              onRemove={() => onRemove(field.id)}
            />
          );
        })}
      <div className={styles.addables}>
        {sorted
          .filter((field) => !(field.id in answers))
          .map((field) => (
            <button
              key={field.id}
              type="button"
              onClick={() =>
                onChange({
                  [field.id]: field.type === "fee-list" ? [newFee] : "",
                })
              }
            >
              + {field.shortLabel ?? field.label}
            </button>
          ))}
        {fees && currentFees && (
          <button
            type="button"
            onClick={() => onChange({ [fees.id]: [...currentFees, newFee] })}
          >
            + Outra taxa
          </button>
        )}
      </div>
    </section>
  );
}
