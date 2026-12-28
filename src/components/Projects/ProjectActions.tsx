"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  DialogContentText,
  TextField,
} from "@mui/material";

import {
  deleteProject,
  finishProject,
  renameProject,
  reopenProject,
} from "@/app/actions/projects";
import { FormDialog } from "@/components/FormDialog/FormDialog";

type ProjectActionsProps = {
  projectId: string;
  name: string;
  isFinished: boolean;
};

export function ProjectActions({
  projectId,
  name,
  isFinished,
}: ProjectActionsProps) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleToggleFinished() {
    setFailed(false);
    startTransition(async () => {
      try {
        await (isFinished ? reopenProject : finishProject)(projectId);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
        <FormDialog
          trigger={{ children: "Renomear", variant: "outlined" }}
          title="Renomear projeto"
          submitLabel="Salvar nome"
          errorMessage="Não foi possível renomear o projeto. Tente novamente."
          onSubmit={async (form) => {
            const newName = String(form.get("name")).trim();

            if (!newName) {
              return "Informe um nome para o projeto.";
            }

            await renameProject(projectId, newName);
          }}
        >
          <TextField
            autoFocus
            fullWidth
            name="name"
            label="Nome do projeto"
            defaultValue={name}
            slotProps={{ htmlInput: { maxLength: 120 } }}
          />
        </FormDialog>
        <Button
          variant="outlined"
          onClick={handleToggleFinished}
          disabled={isPending}
        >
          {isFinished ? "Reabrir" : "Concluir"}
        </Button>
        <FormDialog
          trigger={{ children: "Excluir", color: "error" }}
          title="Excluir projeto?"
          submitLabel="Excluir"
          destructive
          errorMessage="Não foi possível excluir o projeto. Tente novamente."
          onSubmit={async () => {
            await deleteProject(projectId);
            router.replace("/projetos");
          }}
        >
          <DialogContentText>
            “{name}” será excluído. As partes cronometradas passam para “Sem
            projeto”, e os cálculos continuam no histórico.
          </DialogContentText>
        </FormDialog>
      </Box>
      {failed && (
        <Alert severity="error">
          Não foi possível alterar o projeto. Tente novamente.
        </Alert>
      )}
    </>
  );
}
