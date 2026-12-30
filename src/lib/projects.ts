import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { WorkSession, WorkTime } from "@/domain/calculators/work-time";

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

export type CalculatorProject = WorkTime & {
  id: string;
  name: string;
  /** What the last price of the project was made with. */
  lastInput?: Record<string, unknown>;
};

/**
 * Projects that can receive a price: the ones in progress, and the one the
 * person came from, even if it is already finished.
 */
export async function loadCalculatorProjects(
  supabase: SupabaseClient,
  calculatorId: string,
  currentProjectId?: string,
): Promise<CalculatorProject[]> {
  const [projects, prices] = await Promise.all([
    supabase
      .from("project_summaries")
      .select("id, name, total_seconds, part_count")
      .eq("calculator_id", calculatorId)
      .or(
        `finished_at.is.null${currentProjectId ? `,id.eq.${currentProjectId}` : ""}`,
      )
      .order("last_used_at", { ascending: false }),
    supabase
      .from("calculations")
      .select("project_id, input_snapshot")
      .eq("calculator_id", calculatorId)
      .not("project_id", "is", null)
      .order("created_at", { ascending: false }),
  ]);

  if (projects.error || prices.error) {
    throw new Error("Não foi possível carregar os projetos.");
  }

  return projects.data.map((row) => ({
    id: row.id,
    name: row.name,
    totalSeconds: row.total_seconds,
    partCount: row.part_count,
    lastInput: prices.data.find((price) => price.project_id === row.id)
      ?.input_snapshot,
  }));
}
