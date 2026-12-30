"use client";

import { useState, useTransition } from "react";

import { addWorkSession } from "@/app/actions/work-sessions";
import { DurationStepper } from "@/components/DurationStepper/DurationStepper";
import { MAX_PART_SECONDS } from "@/domain/calculators/work-time";

import styles from "./projects.module.css";

export function AddPart({ projectId }: { projectId: string | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [minutes, setMinutes] = useState(0);
  const [endedAt, setEndedAt] = useState("");
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function open() {
    setMinutes(0);
    setEndedAt("");
    setError(undefined);
    setIsOpen(true);
  }

  function handleAdd() {
    const seconds = minutes * 60;

    if (seconds < 60 || seconds > MAX_PART_SECONDS) {
      setError("Informe um tempo de 1 minuto a 24 horas.");
      return;
    }

    setError(undefined);
    startTransition(async () => {
      try {
        await addWorkSession({
          seconds,
          // Without a date, the part ends now.
          endedAt: (endedAt ? new Date(endedAt) : new Date()).toISOString(),
          projectId,
        });
        setIsOpen(false);
      } catch {
        setError("Não foi possível somar o tempo. Tente novamente.");
      }
    });
  }

  if (!isOpen) {
    return (
      <button type="button" className={styles.addPart} onClick={open}>
        + Somar um tempo que faltou
      </button>
    );
  }

  return (
    <div className={styles.addForm} role="group" aria-label="Tempo que faltou">
      <h3>Quanto tempo faltou?</h3>
      <DurationStepper minutes={minutes} step={5} onChange={setMinutes} />
      <label>
        Quando foi? Vazio vale agora.
        <input
          type="datetime-local"
          value={endedAt}
          onChange={(event) => setEndedAt(event.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.addActions}>
        <button
          type="button"
          className={styles.link}
          disabled={isPending}
          onClick={() => setIsOpen(false)}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={styles.confirm}
          disabled={isPending}
          onClick={handleAdd}
        >
          {isPending ? "Somando..." : "Somar"}
        </button>
      </div>
    </div>
  );
}
