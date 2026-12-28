import { notFound } from "next/navigation";
import { Button, Container, Stack, Typography } from "@mui/material";

import { PartList } from "@/components/Projects/PartList";
import { formatDuration } from "@/domain/calculators/work-time";
import { loadParts, loadProjectNames } from "@/lib/projects";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoosePartsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const [parts, projects] = await Promise.all([
    loadParts(supabase, null),
    loadProjectNames(supabase),
  ]);
  const total = parts.reduce((sum, part) => sum + part.seconds, 0);

  return (
    <Container maxWidth="sm" className="history-page">
      <Stack spacing={2}>
        <Button href="/projetos" variant="outlined" fullWidth>
          Voltar aos projetos
        </Button>
        <div>
          <Typography variant="h2" component="h1">
            Sem projeto
          </Typography>
          <Typography color="text.secondary">
            Total: {formatDuration(total)}. Mova as partes para os projetos
            delas.
          </Typography>
        </div>
        <PartList parts={parts} projectId={null} projects={projects} />
      </Stack>
    </Container>
  );
}
