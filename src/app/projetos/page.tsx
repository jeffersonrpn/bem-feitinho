import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Container,
  Stack,
  Typography,
} from "@mui/material";

import { NewProjectButton } from "@/components/Projects/NewProjectButton";
import { ProjectsNav } from "@/components/Projects/ProjectsNav";
import { calculators } from "@/domain/calculators";
import { formatDuration } from "@/domain/calculators/work-time";
import { formatDate } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type ProjectsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function ProjectsPage({
  searchParams,
}: ProjectsPageProps) {
  const showFinished = (await searchParams).situacao === "concluidos";
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Container maxWidth="sm" className="history-page">
        <Typography variant="h2" component="h1">
          Seus projetos
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.75 }}>
          Entre com o Google para criar e acompanhar seus projetos.
        </Typography>
      </Container>
    );
  }

  const summaries = supabase
    .from("project_summaries")
    .select("id, name, calculator_id, total_seconds, last_part_at")
    .order("last_used_at", { ascending: false });
  const [{ data: projects, error }, { count: looseParts }] = await Promise.all([
    showFinished
      ? summaries.not("finished_at", "is", null)
      : summaries.is("finished_at", null),
    supabase
      .from("work_sessions")
      .select("id", { count: "exact", head: true })
      .is("project_id", null),
  ]);

  return (
    <Container maxWidth="sm" className="history-page">
      <Stack spacing={2}>
        <ProjectsNav current="/projetos" />
        <Typography variant="h2" component="h1">
          {showFinished ? "Projetos concluídos" : "Projetos em andamento"}
        </Typography>

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          <NewProjectButton />
          <Button
            variant="outlined"
            href={showFinished ? "/projetos" : "/projetos?situacao=concluidos"}
          >
            {showFinished ? "Ver em andamento" : "Ver concluídos"}
          </Button>
        </Box>

        {error && (
          <Alert severity="error">
            Não foi possível carregar seus projetos.
          </Alert>
        )}

        {projects?.length === 0 && (
          <Typography color="text.secondary">
            {showFinished
              ? "Nenhum projeto concluído."
              : "Nenhum projeto em andamento. Crie um para somar o tempo de trabalho."}
          </Typography>
        )}

        {projects?.map((project) => (
          <Card key={project.id} className="history-card">
            <CardActionArea href={`/projetos/${project.id}`}>
              <CardContent>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 1,
                  }}
                >
                  <Typography
                    variant="h6"
                    component="h2"
                    sx={{ fontWeight: 800, overflowWrap: "anywhere", minWidth: 0 }}
                  >
                    {project.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={
                      calculators.find(
                        (calculator) => calculator.id === project.calculator_id,
                      )?.name ?? "Trabalho artesanal"
                    }
                  />
                </Box>
                <Typography sx={{ fontWeight: 800 }} color="primary.dark">
                  {formatDuration(project.total_seconds)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {project.last_part_at
                    ? `Última parte em ${formatDate(project.last_part_at)}`
                    : "Nenhuma parte cronometrada"}
                </Typography>
              </CardContent>
            </CardActionArea>
          </Card>
        ))}

        {!showFinished && Boolean(looseParts) && (
          <Button href="/projetos/sem-projeto" variant="outlined">
            {looseParts === 1
              ? "Sem projeto: 1 parte"
              : `Sem projeto: ${looseParts} partes`}
          </Button>
        )}
      </Stack>
    </Container>
  );
}
