import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkSession } from "@/domain/calculators/work-time";

export type SupabaseClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

/** The parts of a project, or the ones without a project when it is null. */
export async function loadParts(
  supabase: SupabaseClient,
  projectId: string | null,
): Promise<WorkSession[]> {
  const parts = supabase
    .from("work_sessions")
    .select("id, seconds, ended_at")
    .order("ended_at", { ascending: false });
  const { data, error } = await (projectId === null
    ? parts.is("project_id", null)
    : parts.eq("project_id", projectId));

  if (error) {
    throw new Error("Não foi possível carregar as partes.");
  }

  return data.map((row) => ({
    id: row.id,
    seconds: row.seconds,
    endedAt: row.ended_at,
  }));
}

/** Every project, finished ones included, because they still accept parts. */
export async function loadProjectNames(
  supabase: SupabaseClient,
): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase
    .from("project_summaries")
    .select("id, name")
    .order("last_used_at", { ascending: false });

  if (error) {
    throw new Error("Não foi possível carregar os projetos.");
  }

  return data;
}
