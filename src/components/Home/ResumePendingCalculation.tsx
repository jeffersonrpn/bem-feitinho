"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@mui/material";

import { savePrice } from "@/app/actions/calculator";
import { PENDING_CALCULATION_KEY } from "@/lib/pending-calculation";

/** Saves the price that was waiting for the login, and opens its project. */
export function ResumePendingCalculation() {
  const router = useRouter();
  const [status, setStatus] = useState<"saving" | "failed">();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const pending = sessionStorage.getItem(PENDING_CALCULATION_KEY);

    if (!pending) {
      return;
    }

    // Removed first, so that opening the page twice does not save it twice.
    sessionStorage.removeItem(PENDING_CALCULATION_KEY);

    async function save(value: string) {
      setStatus("saving");

      try {
        const projectId = await savePrice(JSON.parse(value));
        router.replace(`/projetos/${projectId}`);
      } catch {
        sessionStorage.setItem(PENDING_CALCULATION_KEY, value);
        setStatus("failed");
      }
    }

    void save(pending);
  }, [router, attempt]);

  if (status === "saving") {
    return <Alert severity="info">Guardando o seu preço...</Alert>;
  }

  return status === "failed" ? (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={() => setAttempt(attempt + 1)}>
          Tentar de novo
        </Button>
      }
    >
      Não foi possível guardar o seu preço.
    </Alert>
  ) : null;
}
