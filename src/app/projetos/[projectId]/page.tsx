import { notFound } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import { z } from "zod";

import { PartList } from "@/components/Projects/PartList";
import { ProjectActions } from "@/components/Projects/ProjectActions";
import { calculators } from "@/domain/calculators";
import { formatDuration } from "@/domain/calculators/work-time";
import { formatDate } from "@/lib/format";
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

  const [{ data: project, error }, parts, projects] = await Promise.all([
    supabase
      .from("project_summaries")
      .select("name, calculator_id, finished_at, total_seconds, part_count")
      .eq("id", projectId)
      .maybeSingle(),
    loadParts(supabase, projectId),
    loadProjectNames(supabase),
  ]);

  if (error) {
    throw new Error("Não foi possível carregar o projeto.");
  }

  if (!project) {
    notFound();
  }

  const calculator = calculators.find(
    (item) => item.id === project.calculator_id,
  );

  return (
    <Container maxWidth="sm" className="history-page">
      <Stack spacing={2}>
        <Button href="/projetos" variant="outlined" fullWidth>
          Voltar aos projetos
        </Button>

        <div>
          <Typography
            variant="h2"
            component="h1"
            sx={{ overflowWrap: "anywhere" }}
          >
            {project.name}
          </Typography>
          <Typography color="text.secondary">
            {calculator?.name ?? "Trabalho artesanal"} ·{" "}
            {project.finished_at
              ? `concluído em ${formatDate(project.finished_at)}`
              : "em andamento"}
          </Typography>
        </div>

        <ProjectActions
          projectId={projectId}
          name={project.name}
          isFinished={Boolean(project.finished_at)}
        />

        <Card>
          <CardContent>
            <Typography color="text.secondary">Tempo total</Typography>
            <Typography variant="h3" component="p" color="primary.dark">
              {formatDuration(project.total_seconds)}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {project.part_count === 1
                ? "1 parte"
                : `${project.part_count} partes`}
            </Typography>
          </CardContent>
        </Card>

        <PartList parts={parts} projectId={projectId} projects={projects} />
      </Stack>
    </Container>
  );
}
