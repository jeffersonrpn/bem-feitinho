"use client";

import { useEffect, useEffectEvent, useState } from "react";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import {
  getCalculatorProjects,
  type CalculatorProject,
} from "@/app/actions/projects";
import { deleteWorkSession, getWorkSessions } from "@/app/actions/work-sessions";
import type { WorkTimeConfig } from "@/domain/calculators/types";
import {
  formatDuration,
  getWorkTimeValues,
  type WorkSession,
} from "@/domain/calculators/work-time";
import { formatDateTime } from "@/lib/format";

export type LinkedProject = { id: string; name: string };

type WorkTimePickerProps = {
  calculatorId: string;
  config: WorkTimeConfig;
  initialProjectId?: string;
  /** The project that the calculation will be linked to. */
  project?: LinkedProject;
  onApply: (values: Record<string, number>, project?: LinkedProject) => void;
  onUnlink: () => void;
};

export function WorkTimePicker({
  calculatorId,
  config,
  initialProjectId,
  project,
  onApply,
  onUnlink,
}: WorkTimePickerProps) {
  const [projects, setProjects] = useState<CalculatorProject[]>([]);
  const [sessions, setSessions] = useState<WorkSession[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [removingId, setRemovingId] = useState<string>();
  const [removeError, setRemoveError] = useState<string>();

  const applyProject = useEffectEvent((chosen: CalculatorProject) => {
    onApply(getWorkTimeValues(config, chosen), {
      id: chosen.id,
      name: chosen.name,
    });
  });

  useEffect(() => {
    let isCurrent = true;

    Promise.all([
      getCalculatorProjects(calculatorId, initialProjectId),
      getWorkSessions(),
    ])
      .then(([loadedProjects, loadedSessions]) => {
        if (!isCurrent) return;

        setProjects(loadedProjects);
        setSessions(loadedSessions);

        const initialProject = loadedProjects.find(
          (item) => item.id === initialProjectId,
        );
        if (initialProject) applyProject(initialProject);
      })
      .catch(() => {
        if (isCurrent) setLoadFailed(true);
      });

    return () => {
      isCurrent = false;
    };
  }, [calculatorId, initialProjectId]);

  if (loadFailed) {
    return (
      <Typography variant="caption" color="text.secondary">
        Não foi possível carregar os tempos cronometrados.
      </Typography>
    );
  }

  // Most people have no device, so the option only shows up when it is useful.
  if (projects.length === 0 && sessions.length === 0 && !isOpen) {
    return null;
  }

  const selectedSessions = sessions.filter((session) =>
    selectedIds.includes(session.id),
  );
  const selectedSeconds = selectedSessions.reduce(
    (total, session) => total + session.seconds,
    0,
  );

  function toggle(sessionId: string) {
    setSelectedIds((current) =>
      current.includes(sessionId)
        ? current.filter((id) => id !== sessionId)
        : [...current, sessionId],
    );
  }

  async function handleRemove(sessionId: string) {
    setRemoveError(undefined);
    setRemovingId(sessionId);

    try {
      await deleteWorkSession(sessionId);
      setSessions((current) =>
        current.filter((session) => session.id !== sessionId),
      );
      setSelectedIds((current) => current.filter((id) => id !== sessionId));
    } catch {
      setRemoveError("Não foi possível remover o tempo. Tente novamente.");
    } finally {
      setRemovingId(undefined);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outlined"
        startIcon={<TimerRoundedIcon />}
        onClick={() => setIsOpen(true)}
      >
        Usar tempo cronometrado
      </Button>
      {project && (
        <Chip
          label={`Projeto: ${project.name}`}
          onDelete={onUnlink}
          sx={{ alignSelf: "flex-start", maxWidth: "100%" }}
        />
      )}

      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="work-time-title"
      >
        <DialogTitle id="work-time-title">Tempo cronometrado</DialogTitle>
        <DialogContent>
          {projects.length > 0 && (
            <Stack spacing={1} sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Use o total de um projeto:
              </Typography>
              {projects.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  variant="outlined"
                  sx={{ justifyContent: "space-between", gap: 1 }}
                  onClick={() => {
                    onApply(getWorkTimeValues(config, item), {
                      id: item.id,
                      name: item.name,
                    });
                    setIsOpen(false);
                  }}
                >
                  <Box
                    component="span"
                    sx={{ textAlign: "left", overflowWrap: "anywhere", minWidth: 0 }}
                  >
                    {item.name}
                  </Box>
                  <Box component="span" sx={{ flexShrink: 0 }}>
                    {formatDuration(item.totalSeconds)}
                  </Box>
                </Button>
              ))}
            </Stack>
          )}
          {sessions.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              {projects.length > 0
                ? "Ou some partes sem projeto:"
                : "Escolha as partes deste trabalho:"}
            </Typography>
          )}
          {projects.length === 0 && sessions.length === 0 && (
            <Typography variant="body2" color="text.secondary">
              Nenhum tempo registrado.
            </Typography>
          )}
          <Stack>
            {sessions.map((session) => {
              const duration = formatDuration(session.seconds);
              const endedAt = formatDateTime(session.endedAt);

              return (
                <Box
                  key={session.id}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={selectedIds.includes(session.id)}
                        onChange={() => toggle(session.id)}
                      />
                    }
                    label={
                      <>
                        <Typography component="span" sx={{ fontWeight: 800 }}>
                          {duration}
                        </Typography>{" "}
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                        >
                          {endedAt}
                        </Typography>
                      </>
                    }
                  />
                  <IconButton
                    aria-label={`Remover parte de ${duration}, ${endedAt}`}
                    size="small"
                    disabled={removingId !== undefined}
                    onClick={() => void handleRemove(session.id)}
                  >
                    <DeleteOutlineRoundedIcon />
                  </IconButton>
                </Box>
              );
            })}
          </Stack>
          {selectedSessions.length > 0 && (
            <Typography sx={{ mt: 1.5 }} aria-live="polite">
              Total: <strong>{formatDuration(selectedSeconds)}</strong>
            </Typography>
          )}
          {config.type === "sessions" && (
            <Typography variant="caption" color="text.secondary">
              As horas por sessão são a média, arredondada para meia hora.
            </Typography>
          )}
          {removeError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {removeError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={() => setIsOpen(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="contained"
            disabled={selectedSessions.length === 0}
            onClick={() => {
              onApply(
                getWorkTimeValues(config, {
                  totalSeconds: selectedSeconds,
                  partCount: selectedSessions.length,
                }),
              );
              setIsOpen(false);
            }}
          >
            Usar tempo
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
