import { notFound } from "next/navigation";
import {
  Box,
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
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";
import {
  formatDuration,
  getPricedSeconds,
} from "@/domain/calculators/work-time";
import { formatDate, formatMoney } from "@/lib/format";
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

  const [
    { data: project, error },
    { data: calculations, error: calculationsError },
    parts,
    projects,
  ] = await Promise.all([
    supabase
      .from("project_summaries")
      .select("name, calculator_id, finished_at, total_seconds, part_count")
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

  if (error || calculationsError) {
    throw new Error("Não foi possível carregar o projeto.");
  }

  if (!project) {
    notFound();
  }

  const calculator = calculators.find(
    (item) => item.id === project.calculator_id,
  );

  // The most recent price is the one that counts.
  const pricedSeconds = calculator?.workTime && calculations[0]
    ? getPricedSeconds(calculator.workTime, calculations[0].input_snapshot)
    : undefined;
  const difference = pricedSeconds === undefined
    ? 0
    : project.total_seconds - pricedSeconds;

  return (
    <Container maxWidth="sm" className="history-page">
      <Stack spacing={2}>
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

        <Card>
          <CardContent>
            <Stack spacing={1}>
              <Typography variant="h5" component="h2">
                Preço
              </Typography>
              {pricedSeconds !== undefined && (
                <>
                  <Box className="result-row">
                    <span>Tempo usado no preço</span>
                    <span className="result-row-value">
                      {formatDuration(pricedSeconds)}
                    </span>
                  </Box>
                  <Box className="result-row">
                    <span>Tempo cronometrado</span>
                    <span className="result-row-value">
                      {formatDuration(project.total_seconds)}
                    </span>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {project.total_seconds === 0
                      ? "Quando houver tempo cronometrado, ele é comparado com o do preço."
                      : Math.abs(difference) < 60
                        ? "O tempo do preço é igual ao cronometrado."
                        : `O trabalho levou ${formatDuration(Math.abs(difference))} a ${difference > 0 ? "mais" : "menos"} que o tempo do preço.`}
                  </Typography>
                </>
              )}
              {calculations.length === 0 && (
                <Typography color="text.secondary">
                  Nenhum preço calculado para este projeto.
                </Typography>
              )}
              {calculations.map((calculation) => (
                <Button
                  key={calculation.id}
                  href={`/historico/${calculation.id}`}
                  sx={{ justifyContent: "space-between" }}
                >
                  <span>{formatDate(calculation.created_at)}</span>
                  <span>{formatMoney(calculation.adjusted_total)}</span>
                </Button>
              ))}
              {calculator && (
                <Button
                  href={`/calculadora/${getCalculatorRouteSegment(calculator.id)}?projeto=${projectId}`}
                  variant="contained"
                >
                  Calcular preço com este tempo
                </Button>
              )}
            </Stack>
          </CardContent>
        </Card>

        <PartList parts={parts} projectId={projectId} projects={projects} />
      </Stack>
    </Container>
  );
}
