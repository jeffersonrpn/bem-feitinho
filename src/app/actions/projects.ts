"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { calculators } from "@/domain/calculators";
import type { WorkTime } from "@/domain/calculators/work-time";
import { requireUser } from "@/lib/supabase/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const idSchema = z.guid();
const nameSchema = z.string().trim().min(1).max(120);

export async function createProject(name: string, calculatorId: string) {
  const { supabase, user } = await requireUser();

  if (!calculators.some((calculator) => calculator.id === calculatorId)) {
    throw new Error("Tipo de trabalho inválido.");
  }

  const { data, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      name: nameSchema.parse(name),
      calculator_id: calculatorId,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error("Não foi possível criar o projeto.");
  }

  revalidatePath("/projetos", "layout");
  return data.id as string;
}

export async function createProjectFromCalculation(calculationId: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc(
    "create_project_from_calculation",
    { p_calculation_id: idSchema.parse(calculationId) },
  );

  if (error) {
    throw new Error("Não foi possível criar o projeto.");
  }

  revalidatePath("/projetos", "layout");
  revalidatePath(`/historico/${calculationId}`);
  return data as string;
}

export type CalculatorProject = WorkTime & { id: string; name: string };

/**
 * Projects that can fill in the time of a calculator: the ones in progress,
 * and the one the person came from, even if it is already finished.
 */
export async function getCalculatorProjects(
  calculatorId: string,
  currentProjectId?: string,
): Promise<CalculatorProject[]> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const currentId = idSchema.safeParse(currentProjectId).data;
  const { data, error } = await supabase
    .from("project_summaries")
    .select("id, name, total_seconds, part_count")
    .eq("calculator_id", calculatorId)
    .or(`finished_at.is.null${currentId ? `,id.eq.${currentId}` : ""}`)
    .order("last_used_at", { ascending: false });

  if (error) {
    throw new Error("Não foi possível carregar os projetos.");
  }

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    totalSeconds: row.total_seconds,
    partCount: row.part_count,
  }));
}

async function updateProject(
  projectId: string,
  changes: {
    name?: string;
    finished_at?: string | null;
    activated_at?: string;
  },
) {
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("projects")
    .update(changes)
    .eq("id", idSchema.parse(projectId))
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    throw new Error("Não foi possível alterar o projeto.");
  }

  revalidatePath("/projetos", "layout");
}

export async function renameProject(projectId: string, name: string) {
  await updateProject(projectId, { name: nameSchema.parse(name) });
}

export async function finishProject(projectId: string) {
  await updateProject(projectId, { finished_at: new Date().toISOString() });
}

export async function reopenProject(projectId: string) {
  // A reopened project goes back to the top of the device list.
  await updateProject(projectId, {
    finished_at: null,
    activated_at: new Date().toISOString(),
  });
}

/** The database keeps the parts and calculations, without a project. */
export async function deleteProject(projectId: string) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", idSchema.parse(projectId))
    .eq("user_id", user.id);

  if (error) {
    throw new Error("Não foi possível excluir o projeto.");
  }

  revalidatePath("/projetos", "layout");
}
