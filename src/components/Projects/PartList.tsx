"use client";

import {
  Box,
  Card,
  CardContent,
  DialogContentText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import {
  addWorkSession,
  changeWorkSessionDuration,
  deleteWorkSession,
  moveWorkSession,
} from "@/app/actions/work-sessions";
import { FormDialog } from "@/components/FormDialog/FormDialog";
import {
  formatDuration,
  parseDuration,
  type WorkSession,
} from "@/domain/calculators/work-time";
import { formatDateTime } from "@/lib/format";

const NO_PROJECT = "none";
const INVALID_DURATION = "Informe uma duração de 1 minuto a 24 horas.";

type PartListProps = {
  parts: WorkSession[];
  /** Null for the parts without a project. */
  projectId: string | null;
  /** Projects that can receive a part. */
  projects: { id: string; name: string }[];
};

function DurationFields({ seconds = 0 }: { seconds?: number }) {
  const minutes = Math.round(seconds / 60);

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
      <TextField
        name="hours"
        label="Horas"
        type="number"
        defaultValue={Math.floor(minutes / 60)}
        slotProps={{ htmlInput: { min: 0, max: 24, step: 1 } }}
      />
      <TextField
        name="minutes"
        label="Minutos"
        type="number"
        defaultValue={minutes % 60}
        slotProps={{ htmlInput: { min: 0, max: 59, step: 1 } }}
      />
    </Box>
  );
}

function readDuration(form: FormData) {
  return parseDuration(
    String(form.get("hours")),
    String(form.get("minutes")),
  );
}

export function PartList({ parts, projectId, projects }: PartListProps) {
  const destinations = projects.filter((project) => project.id !== projectId);

  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h5" component="h2">
          Partes
        </Typography>
        <FormDialog
          trigger={{ children: "Adicionar parte" }}
          title="Adicionar parte"
          submitLabel="Adicionar"
          errorMessage="Não foi possível adicionar a parte. Tente novamente."
          onSubmit={async (form) => {
            const seconds = readDuration(form);
            const endedAt = new Date(String(form.get("endedAt")));

            if (seconds === null) {
              return INVALID_DURATION;
            }

            await addWorkSession({
              seconds,
              // Without a date, the part ends now.
              endedAt: (Number.isNaN(endedAt.getTime())
                ? new Date()
                : endedAt
              ).toISOString(),
              projectId,
            });
          }}
        >
          <DurationFields />
          <TextField
            name="endedAt"
            label="Data e hora (opcional)"
            type="datetime-local"
            helperText="Sem data, vale a hora atual."
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </FormDialog>
      </Box>

      {parts.length === 0 && (
        <Typography color="text.secondary">
          Nenhuma parte cronometrada.
        </Typography>
      )}

      {parts.map((part) => {
        const duration = formatDuration(part.seconds);
        const endedAt = formatDateTime(part.endedAt);
        const label = `parte de ${duration}, ${endedAt}`;

        return (
          <Card key={part.id} className="history-card">
            <CardContent>
              <Typography sx={{ fontWeight: 800 }}>{duration}</Typography>
              <Typography variant="body2" color="text.secondary">
                {endedAt}
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", mt: 0.5, mx: -1 }}>
                <FormDialog
                  trigger={{
                    children: "Mover",
                    size: "small",
                    "aria-label": `Mover ${label}`,
                    disabled: destinations.length === 0 && projectId === null,
                  }}
                  title="Mover parte"
                  submitLabel="Mover"
                  errorMessage="Não foi possível mover a parte. Tente novamente."
                  onSubmit={async (form) => {
                    const destination = String(form.get("project"));

                    if (!destination) {
                      return "Escolha um projeto.";
                    }

                    await moveWorkSession(
                      part.id,
                      destination === NO_PROJECT ? null : destination,
                    );
                  }}
                >
                  <TextField
                    select
                    fullWidth
                    name="project"
                    label="Projeto"
                    defaultValue=""
                  >
                    {projectId !== null && (
                      <MenuItem value={NO_PROJECT}>Sem projeto</MenuItem>
                    )}
                    {destinations.map((project) => (
                      <MenuItem key={project.id} value={project.id}>
                        {project.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </FormDialog>
                <FormDialog
                  trigger={{
                    children: "Corrigir",
                    size: "small",
                    "aria-label": `Corrigir ${label}`,
                  }}
                  title="Corrigir duração"
                  submitLabel="Salvar"
                  errorMessage="Não foi possível corrigir a parte. Tente novamente."
                  onSubmit={async (form) => {
                    const seconds = readDuration(form);

                    if (seconds === null) {
                      return INVALID_DURATION;
                    }

                    // The form has no seconds: saving it untouched keeps them.
                    if (seconds !== Math.round(part.seconds / 60) * 60) {
                      await changeWorkSessionDuration(part.id, seconds);
                    }
                  }}
                >
                  <DurationFields seconds={part.seconds} />
                </FormDialog>
                <FormDialog
                  trigger={{
                    children: "Remover",
                    size: "small",
                    color: "error",
                    "aria-label": `Remover ${label}`,
                  }}
                  title="Remover parte?"
                  submitLabel="Remover"
                  destructive
                  errorMessage="Não foi possível remover a parte. Tente novamente."
                  onSubmit={() => deleteWorkSession(part.id)}
                >
                  <DialogContentText>
                    A parte de {duration} ({endedAt}) será apagada, e o tempo
                    sai do total.
                  </DialogContentText>
                </FormDialog>
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Stack>
  );
}
