"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { createPairingCode, disconnectDevice } from "@/app/actions/assistant";
import { logoutAction } from "@/app/actions/auth";
import { useUndo } from "@/components/Undo/UndoProvider";
import { formatDateTime } from "@/lib/format";

import { DevicePicture } from "./DevicePicture";
import styles from "./device.module.css";

const CHECK_MILLISECONDS = 4000;

type Device = { id: string; connectedAt: string };

type DeviceScreenProps = {
  /** The newest first. Undefined when they could not be loaded. */
  devices?: Device[];
  userName: string;
  codeMilliseconds: number;
};

type Pairing = {
  code: string;
  isExpired: boolean;
  /** The devices from before the code. Another one means it was used. */
  knownIds: string[];
};

function getMessage(count: number, pairing?: Pairing) {
  if (pairing?.isExpired) {
    return {
      title: "O código venceu",
      text: "Peça outro para continuar.",
    };
  }

  if (pairing) {
    return {
      title: "Digite no aparelho",
      text: "No aparelho, abra Ajustes, depois Sync, e digite estes números. Eles valem por 5 minutos.",
    };
  }

  return count > 0
    ? {
        title: count === 1
          ? "Seu assistente está conectado"
          : `${count} aparelhos conectados`,
        text: "O tempo que você cronometra aparece aqui, dentro de cada projeto.",
      }
    : {
        title: "Nenhum aparelho conectado",
        text: "Conecte o gatinho para marcar o tempo sem pegar no celular.",
      };
}

export function DeviceScreen({
  devices,
  userName,
  codeMilliseconds,
}: DeviceScreenProps) {
  const router = useRouter();
  const { removedIds, say, remove } = useUndo();
  const [lastPairing, setLastPairing] = useState<Pairing>();
  const [isPending, startTransition] = useTransition();
  const connected = devices?.filter(({ id }) => !removedIds.includes(id)) ?? [];
  const wasUsed = devices?.some(
    ({ id }) => !lastPairing?.knownIds.includes(id),
  );
  const pairing = wasUsed ? undefined : lastPairing;
  const code = pairing && !pairing.isExpired ? pairing.code : undefined;

  // Shows the device as soon as the person types the code on it.
  useEffect(() => {
    if (!code) {
      return;
    }

    const check = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, CHECK_MILLISECONDS);
    const expire = setTimeout(
      () =>
        setLastPairing((current) => current && { ...current, isExpired: true }),
      codeMilliseconds,
    );

    return () => {
      clearInterval(check);
      clearTimeout(expire);
    };
  }, [code, codeMilliseconds, router]);

  function handleConnect() {
    startTransition(async () => {
      try {
        const newCode = await createPairingCode();
        setLastPairing({
          code: newCode,
          isExpired: false,
          knownIds: devices?.map(({ id }) => id) ?? [],
        });
      } catch {
        say({ text: "Não foi possível gerar o código. Tente novamente." });
      }
    });
  }

  if (!devices) {
    return (
      <main className={styles.page}>
        <h1>Não foi possível ver o aparelho</h1>
        <p>Atualize a página para tentar de novo.</p>
      </main>
    );
  }

  const { title, text } = getMessage(connected.length, pairing);
  const connectLabel = pairing?.isExpired
    ? "Gerar outro código"
    : connected.length > 0
      ? "Conectar outro aparelho"
      : "Conectar aparelho";

  return (
    <main className={styles.page}>
      <h1>{title}</h1>
      <DevicePicture code={code} />
      <p>{text}</p>

      {code ? (
        <button
          type="button"
          className={styles.link}
          onClick={() => setLastPairing(undefined)}
        >
          Voltar
        </button>
      ) : (
        <button
          type="button"
          className={styles.main}
          disabled={isPending}
          onClick={handleConnect}
        >
          {isPending ? "Gerando o código..." : connectLabel}
        </button>
      )}

      {!code && connected.length > 0 && (
        <ul className={styles.devices}>
          {connected.map((device) => {
            const connectedAt = formatDateTime(device.connectedAt);

            return (
              <li key={device.id}>
                <span>Conectado em {connectedAt}</span>
                <button
                  type="button"
                  className={styles.dangerLink}
                  aria-label={`Desconectar o aparelho de ${connectedAt}`}
                  onClick={() =>
                    remove({
                      id: device.id,
                      path: "/assistente",
                      text: "Aparelho desconectado",
                      errorText:
                        "Não foi possível desconectar o aparelho. Tente novamente.",
                      commit: () => disconnectDevice(device.id),
                    })
                  }
                >
                  Desconectar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form action={logoutAction} className={styles.account}>
        <span>Você entrou como {userName}</span>
        <button type="submit" className={styles.link}>
          Sair da conta
        </button>
      </form>
    </main>
  );
}
