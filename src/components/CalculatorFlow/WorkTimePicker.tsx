"use client";

import { useEffect, useState } from "react";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import TimerRoundedIcon from "@mui/icons-material/TimerRounded";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

import { deleteWorkSession, getWorkSessions } from "@/app/actions/work-sessions";
import type { WorkTimeConfig } from "@/domain/calculators/types";
import {
  formatDuration,
  getWorkTimeValues,
  type WorkSession,
} from "@/domain/calculators/work-time";

type WorkTimePickerProps = {
  config: WorkTimeConfig;
  onApply: (values: Record<string, number>) => void;
};

function formatEndedAt(endedAt: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(endedAt));
}

export function WorkTimePicker({ config, onApply }: WorkTimePickerProps) {
  const [sessions, setSessions] = useState<WorkSession[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [removingId, setRemovingId] = useState<string>();
  const [removeError, setRemoveError] = useState<string>();

  useEffect(() => {
    let isCurrent = true;

    getWorkSessions()
      .then((loaded) => {
        if (isCurrent) setSessions(loaded);
      })
      .catch(() => {
        if (isCurrent) setLoadFailed(true);
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  if (loadFailed) {
    return (
      <Typography variant="caption" color="text.secondary">
        Não foi possível carregar os tempos do assistente.
      </Typography>
    );
  }

  // Most people have no device, so the option only shows up when it is useful.
  if (sessions.length === 0 && !isOpen) {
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
        Usar tempo do assistente
      </Button>

      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="work-time-title"
      >
        <DialogTitle id="work-time-title">Tempo do assistente</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {sessions.length === 0
              ? "Nenhum tempo registrado."
              : "Escolha as sessões deste projeto."}
          </Typography>
          <Stack>
            {sessions.map((session) => {
              const duration = formatDuration(session.seconds);
              const endedAt = formatEndedAt(session.endedAt);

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
                    aria-label={`Remover sessão de ${duration}, ${endedAt}`}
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
              onApply(getWorkTimeValues(config, selectedSessions));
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
