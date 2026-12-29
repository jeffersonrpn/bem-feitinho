"use server";

import { revalidatePath } from "next/cache";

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
  PricingInput,
} from "@/domain/calculators/types";

import type { PriceToSave } from "@/lib/pending-calculation";
import {
  FOREIGN_KEY_VIOLATION,
} from "@/lib/supabase/errors";
import { requireUser } from "@/lib/supabase/require-user";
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

async function calculatePrice(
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

/**
 * Saves a price in a project and returns the id of the project. A price for
 * something new creates the project, which then also appears on the device.
 */
export async function savePrice({
  calculatorId,
  values,
  adjustedTotal,
  priceSource,
  projectName,
  projectId,
}: PriceToSave): Promise<string> {
  if (priceSource !== "manual" && priceSource !== "calculator") {
    throw new Error("Origem do preço inválida.");
  }

  if (!Number.isFinite(adjustedTotal) || adjustedTotal < 0) {
    throw new Error("Preço ajustado inválido.");
  }

  const name = typeof projectName === "string" ? projectName.trim() : "";

  if (!name || name.length > 120) {
    throw new Error("Informe um nome de projeto válido.");
  }

  const calculator = calculators.find((item) => item.id === calculatorId);

  if (!calculator) {
    throw new Error("Calculadora não encontrada.");
  }

  const { supabase, user } = await requireUser();
  const result = await calculatePrice(calculatorId, values);

  const insertCalculation = (linkedProjectId: string | null) => supabase
    .from("calculations")
    .insert({
      user_id: user.id,
      project_name: name,
      calculator_id: calculatorId,
      calculator_version: calculator.contextScoring.calculatorVersion,
      input_snapshot: values,
      result_snapshot: result,
      complexity_score: result.breakdown.complexityScore,
      effort_multiplier: result.breakdown.effortMultiplier,
      suggested_total: result.suggestedTotal,
      adjusted_total: Math.round(adjustedTotal * 100),
      price_source: priceSource,
      currency: "BRL",
      project_id: linkedProjectId,
    })
    .select("id, project_id")
    .single();

  let { data, error } = await insertCalculation(projectId ?? null);

  // The project was deleted meanwhile: the price goes to a new one.
  if (error?.code === FOREIGN_KEY_VIOLATION) {
    ({ data, error } = await insertCalculation(null));
  }

  if (error || !data) {
    throw new Error("Não foi possível salvar o cálculo.");
  }

  if (data.project_id) {
    revalidatePath("/", "layout");
    return data.project_id;
  }

  const { data: newProjectId, error: projectError } = await supabase.rpc(
    "create_project_from_calculation",
    { p_calculation_id: data.id },
  );

  if (projectError) {
    // Without this, trying again would save the same price twice.
    await supabase.from("calculations").delete().eq("id", data.id);
    throw new Error("Não foi possível criar o projeto.");
  }

  revalidatePath("/", "layout");
  return newProjectId;
}
