import { notFound } from "next/navigation";
import { z } from "zod";

import { ProjectScreen } from "@/components/Projects/ProjectScreen";
import { loadParts, loadProjectNames } from "@/lib/projects";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !z.guid().safeParse(projectId).success) {
    notFound();
  }

  const [project, prices, parts, projects] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, calculator_id, finished_at")
      .eq("id", projectId)
      .maybeSingle(),
    supabase
      .from("calculations")
      .select("id, adjusted_total, input_snapshot, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    loadParts(supabase, projectId),
    loadProjectNames(supabase),
  ]);

  if (project.error || prices.error) {
    throw new Error("Não foi possível carregar o projeto.");
  }

  if (!project.data) {
    notFound();
  }

  return (
    <ProjectScreen
      project={{
        id: project.data.id,
        name: project.data.name,
        calculatorId: project.data.calculator_id,
        finishedAt: project.data.finished_at,
      }}
      prices={prices.data}
      parts={parts}
      projects={projects}
    />
  );
}
