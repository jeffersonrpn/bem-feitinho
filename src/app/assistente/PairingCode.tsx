"use client";

import { useState, useTransition } from "react";
import { Alert, Button, Card, CardContent, Typography } from "@mui/material";

import { createPairingCode } from "@/app/actions/assistant";

export function PairingCode() {
  const [code, setCode] = useState<string>();
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function handleGenerate() {
    setError(undefined);
    startTransition(async () => {
      try {
        setCode(await createPairingCode());
      } catch {
        setCode(undefined);
        setError("Não foi possível gerar o código. Tente novamente.");
      }
    });
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2">
          Conectar aparelho
        </Typography>
        {code ? (
          <>
            <Typography
              variant="h3"
              component="p"
              aria-live="polite"
              sx={{ my: 1.5, fontVariantNumeric: "tabular-nums" }}
            >
              {code}
            </Typography>
            <Typography color="text.secondary">
              Digite este código no assistente. Ele vale por 5 minutos e só
              pode ser usado uma vez.
            </Typography>
          </>
        ) : (
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Gere um código e digite-o no assistente.
          </Typography>
        )}
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        <Button
          variant={code ? "outlined" : "contained"}
          onClick={handleGenerate}
          disabled={isPending}
          sx={{ mt: 2 }}
        >
          {isPending ? "Gerando..." : code ? "Gerar outro código" : "Gerar código"}
        </Button>
      </CardContent>
    </Card>
  );
}
