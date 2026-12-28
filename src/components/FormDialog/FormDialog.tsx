"use client";

import { useId, useState, useTransition, type ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  type ButtonProps,
} from "@mui/material";

type FormDialogProps = {
  /** The button that opens the dialog. */
  trigger: ButtonProps;
  title: string;
  submitLabel: string;
  destructive?: boolean;
  errorMessage: string;
  /** Returns a message when the form needs to be corrected. */
  onSubmit: (form: FormData) => Promise<string | void>;
  children: ReactNode;
};

export function FormDialog({
  trigger,
  title,
  submitLabel,
  destructive = false,
  errorMessage,
  onSubmit,
  children,
}: FormDialogProps) {
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(form: FormData) {
    setError(undefined);
    startTransition(async () => {
      try {
        const problem = await onSubmit(form);

        if (problem) {
          setError(problem);
        } else {
          setIsOpen(false);
        }
      } catch {
        setError(errorMessage);
      }
    });
  }

  return (
    <>
      <Button
        type="button"
        {...trigger}
        onClick={() => {
          setError(undefined);
          setIsOpen(true);
        }}
      />
      <Dialog
        open={isOpen}
        onClose={() => {
          if (!isPending) setIsOpen(false);
        }}
        fullWidth
        maxWidth="xs"
        aria-labelledby={titleId}
      >
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit(new FormData(event.currentTarget));
          }}
        >
          <DialogTitle id={titleId}>{title}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {children}
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions className="project-dialog-actions">
            <Button
              type="button"
              onClick={() => setIsOpen(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="contained"
              color={destructive ? "error" : "primary"}
              disabled={isPending}
            >
              {isPending ? "Aguarde..." : submitLabel}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </>
  );
}
