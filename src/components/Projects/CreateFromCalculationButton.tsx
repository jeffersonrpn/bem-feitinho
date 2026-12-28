"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@mui/material";

import { createProjectFromCalculation } from "@/app/actions/projects";

export function CreateFromCalculationButton({
  calculationId,
}: {
  calculationId: string;
}) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    setFailed(false);
    startTransition(async () => {
      try {
        const projectId = await createProjectFromCalculation(calculationId);
        router.push(`/projetos/${projectId}`);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <Button variant="outlined" onClick={handleClick} disabled={isPending}>
        {isPending ? "Criando..." : "Criar projeto deste cálculo"}
      </Button>
      {failed && (
        <Alert severity="error">
          Não foi possível criar o projeto. Tente novamente.
        </Alert>
      )}
    </>
  );
}
