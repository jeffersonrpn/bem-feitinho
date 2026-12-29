import { calculatorEngines } from "@/domain/calculators/engines";
import { createCalculatorSchema } from "@/domain/calculators/schema";
import type {
  CalculatorConfig,
  Fee,
  HistoricalCalculation,
  PricingResult,
} from "@/domain/calculators/types";

/** A fee whose value may still be empty. */
export type FeeDraft = { type: Fee["type"]; value: string };

/**
 * The answers as they are on the screen. Typed numbers are texts, and an
 * optional field is only here after the person adds it.
 */
export type Answers = Record<string, unknown>;

export type Estimate =
  | { status: "ready"; values: Record<string, unknown>; result: PricingResult }
  | { status: "missing"; fieldIds: string[] }
  | { status: "invalid"; message: string };

function isEmpty(value: unknown) {
  return value === undefined || value === "" || value === 0;
}

function readFees(drafts: FeeDraft[]) {
  return drafts
    .filter((fee) => fee.value.trim() !== "")
    .map((fee): Fee => ({ type: fee.type, value: Number(fee.value) }));
}

/** Calculates the price of the answers, or says why it is not possible yet. */
export function estimatePrice(
  calculator: CalculatorConfig,
  answers: Answers,
  history?: HistoricalCalculation[],
): Estimate {
  const missing = calculator.fields.filter(
    (field) => field.required && isEmpty(answers[field.id]),
  );

  if (missing.length > 0) {
    return { status: "missing", fieldIds: missing.map((field) => field.id) };
  }

  // A detail that was added but not filled in yet does not count.
  const input = Object.fromEntries(
    Object.entries(answers).filter(([, value]) => value !== ""),
  );

  for (const field of calculator.fields) {
    if (field.type === "fee-list" && input[field.id]) {
      const fees = readFees(input[field.id] as FeeDraft[]);

      if (
        fees.some(
          ({ type, value }) =>
            !(value >= 0) || (type === "percentage" && value > 100),
        )
      ) {
        return { status: "invalid", message: "A taxa vai de 0 a 100%." };
      }

      input[field.id] = fees.length > 0 ? fees : undefined;
    }
  }

  const parsed = createCalculatorSchema(calculator.fields).safeParse(input);

  if (!parsed.success) {
    return { status: "invalid", message: parsed.error.issues[0].message };
  }

  const values = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined),
  );
  const engine = calculatorEngines[
    calculator.id as keyof typeof calculatorEngines
  ] as unknown as (
    input: Record<string, unknown>,
    history?: HistoricalCalculation[],
  ) => PricingResult;

  try {
    return { status: "ready", values, result: engine(values, history) };
  } catch {
    // The only valid answer that the engines refuse.
    return { status: "invalid", message: "O lucro precisa ser menor que 100%." };
  }
}

/** Puts the values of a saved price back on the screen. */
export function readSavedInput(
  calculator: CalculatorConfig,
  input: Record<string, unknown>,
): Answers {
  const answers: Answers = {};

  for (const field of calculator.fields) {
    const value = input[field.id];

    if (value === undefined || value === null || value === "") {
      continue;
    }

    if (field.type === "fee-list") {
      if (Array.isArray(value) && value.length > 0) {
        answers[field.id] = (value as Fee[]).map((fee) => ({
          type: fee.type,
          value: String(fee.value),
        }));
      }
    } else if (field.required || field.type === "select") {
      answers[field.id] = value;
    } else {
      answers[field.id] = String(value);
    }
  }

  return answers;
}

export type SumRow = { id: string; label: string; amount: number };

/** The parts of the price, without the ones that are zero. */
export function getSumRows(
  calculator: CalculatorConfig,
  { breakdown }: PricingResult,
): SumRow[] {
  const nameOf = (id: string, fallback: string) =>
    calculator.fields.find((field) => field.id === id)?.label ?? fallback;

  return [
    { id: "labor", label: "Seu trabalho", amount: breakdown.baseLabor },
    ...breakdown.adjustments.map(({ id, label, amount }) => ({
      id,
      label: nameOf(id, label),
      amount,
    })),
    { id: "materials", label: "Materiais", amount: breakdown.materials },
    { id: "indirect", label: "Outros custos", amount: breakdown.indirectCosts },
    { id: "fees", label: "Taxas", amount: breakdown.fees.total },
    { id: "profit", label: "Lucro", amount: breakdown.profit },
  ].filter((row) => row.amount !== 0);
}
