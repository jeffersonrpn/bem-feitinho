"use server";

import {
  createCalculatorSchema,
} from "@/domain/calculators/schema";

import {
  calculatorEngines,
} from "@/domain/calculators/engines";

import {
  calculators,
} from "@/domain/calculators";
import type {
  HistoricalCalculation,
  PriceSource,
  PricingInput,
} from "@/domain/calculators/types";

import {
  FOREIGN_KEY_VIOLATION,
} from "@/lib/supabase/errors";
import {
  createSupabaseServerClient,
} from "@/lib/supabase/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function loadCalculationHistory(
  calculatorId: string,
): Promise<HistoricalCalculation[]> {
  const calculator = calculators.find((item) => item.id === calculatorId);

  if (!calculator) {
    throw new Error("Calculadora não encontrada.");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("calculations")
    .select("input_snapshot, adjusted_total, suggested_total, price_source, result_snapshot, currency, calculator_version")
    .eq("calculator_id", calculator.id)
    .eq("calculator_version", calculator.contextScoring.calculatorVersion)
    .eq("currency", calculator.contextScoring.currency)
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    throw new Error("Não foi possível carregar seu histórico de preços.");
  }

  return (data ?? []).flatMap((row) => {
    if (
      !isRecord(row.input_snapshot) ||
      (typeof row.adjusted_total !== "number" &&
        typeof row.suggested_total !== "number") ||
      !Number.isFinite(
        typeof row.adjusted_total === "number"
          ? row.adjusted_total
          : row.suggested_total,
      )
    ) {
      return [];
    }

    const breakdown = isRecord(row.result_snapshot) &&
        isRecord(row.result_snapshot.breakdown)
      ? row.result_snapshot.breakdown
      : undefined;
    const referenceLaborUnit = breakdown &&
      typeof breakdown.referenceLaborUnit === "number" &&
      Number.isFinite(breakdown.referenceLaborUnit)
      ? breakdown.referenceLaborUnit
      : calculator.id === "tattoo" && breakdown &&
          typeof breakdown.referenceHourlyRate === "number" &&
          Number.isFinite(breakdown.referenceHourlyRate)
        ? breakdown.referenceHourlyRate
        : undefined;

    return [{
      inputSnapshot: row.input_snapshot as PricingInput,
      observedPrice: typeof row.adjusted_total === "number"
        ? row.adjusted_total
        : row.suggested_total as number,
      referenceLaborUnit,
      priceSource: row.price_source === "manual" ? "manual" : "calculator",
      suggestedTotal: row.suggested_total,
      currency: row.currency,
      calculatorVersion: row.calculator_version,
    }];
  });
}

export async function getCalculationHistory(calculatorId: string) {
  return loadCalculationHistory(calculatorId);
}

export async function calculatePrice(
  calculatorId: string,
  values: Record<string, unknown>,
) {
  const calculator =
    calculators.find(
      (item) =>
        item.id === calculatorId,
    );

  if (!calculator) {
    throw new Error(
      "Calculadora não encontrada.",
    );
  }

  const schema =
    createCalculatorSchema(
      calculator.fields,
    );

  const parsed =
    schema.safeParse(values);

  if (!parsed.success) {
    throw new Error(
      "Dados inválidos.",
    );
  }


  const engine =
    calculatorEngines[
    calculatorId as keyof typeof calculatorEngines
    ];

  if (!engine) {
    throw new Error(
      "Mecanismo de cálculo não encontrado.",
    );
  }

  const calculate = engine as unknown as (
    input: Record<string, unknown>,
    history?: HistoricalCalculation[],
  ) => ReturnType<typeof engine>;

  try {
    const history = await loadCalculationHistory(calculatorId);
    return calculate(parsed.data, history);
  } catch {
    const result = calculate(parsed.data);
    return {
      ...result,
      contextScore: {
        status: "unavailable" as const,
        reason: "history-unavailable" as const,
        peerCount: 0,
        basePrice: result.suggestedTotal,
      },
    };
  }
}

export async function saveCalculation(
  calculatorId: string,
  values: Record<string, unknown>,
  adjustedTotal: number,
  projectName: string,
  priceSource: PriceSource = "calculator",
  projectId: string | null = null,
) {
  if (priceSource !== "manual" && priceSource !== "calculator") {
    throw new Error("Origem do preço inválida.");
  }

  if (!Number.isFinite(adjustedTotal) || adjustedTotal < 0) {
    throw new Error("Preço ajustado inválido.");
  }

  const normalizedProjectName = typeof projectName === "string"
    ? projectName.trim()
    : "";

  if (!normalizedProjectName || normalizedProjectName.length > 120) {
    throw new Error("Informe um nome de projeto válido.");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Faça login para salvar o cálculo.");
  }

  const result = await calculatePrice(calculatorId, values);
  const adjustedTotalInCents = Math.round(adjustedTotal * 100);
  const calculator = calculators.find((item) => item.id === calculatorId);

  if (!calculator) {
    throw new Error("Calculadora não encontrada.");
  }

  const insertCalculation = (linkedProjectId: string | null) => supabase
    .from("calculations")
    .insert({
      user_id: user.id,
      project_name: normalizedProjectName,
      calculator_id: calculatorId,
      calculator_version: calculator.contextScoring.calculatorVersion,
      input_snapshot: values,
      result_snapshot: result,
      complexity_score: result.breakdown.complexityScore,
      effort_multiplier: result.breakdown.effortMultiplier,
      suggested_total: result.suggestedTotal,
      adjusted_total: adjustedTotalInCents,
      price_source: priceSource,
      currency: "BRL",
      project_id: linkedProjectId,
    })
    .select("id")
    .single();

  let { data, error } = await insertCalculation(projectId);

  // The project was deleted meanwhile: the calculation is still worth saving.
  if (error?.code === FOREIGN_KEY_VIOLATION) {
    ({ data, error } = await insertCalculation(null));
  }

  if (error) {
    throw new Error("Não foi possível salvar o cálculo.");
  }

  return data;
}
