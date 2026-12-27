"use client";

import { useState, useTransition } from "react";
import { Alert, Button } from "@mui/material";

import { disconnectDevice } from "@/app/actions/assistant";

export function DisconnectDeviceButton({ deviceId }: { deviceId: string }) {
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleDisconnect() {
    setFailed(false);
    startTransition(async () => {
      try {
        await disconnectDevice(deviceId);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <>
      <Button color="error" onClick={handleDisconnect} disabled={isPending}>
        {isPending ? "Desconectando..." : "Desconectar"}
      </Button>
      {failed && (
        <Alert severity="error">
          Não foi possível desconectar o aparelho. Tente novamente.
        </Alert>
      )}
    </>
  );
}
