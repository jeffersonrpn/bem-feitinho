"use client";

import { useId, useState, useTransition } from "react";
import { usePathname } from "next/navigation";

import {
  changeWorkSessionDuration,
  deleteWorkSession,
  moveWorkSession,
} from "@/app/actions/work-sessions";
import { DurationStepper } from "@/components/DurationStepper/DurationStepper";
import { Stitches } from "@/components/Home/Stitches";
import { useUndo } from "@/components/Undo/UndoProvider";
import {
  formatDuration,
  MAX_PART_SECONDS,
  type WorkSession,
} from "@/domain/calculators/work-time";
import { formatDateTime } from "@/lib/format";

import styles from "./projects.module.css";

/** Older projects only appear when the person asks for them. */
const MAX_CHOICES = 5;

export type ProjectName = { id: string; name: string };

type PartRowProps = {
  part: WorkSession;
  projectId: string | null;
  /** Projects that can receive the part. */
  destinations: ProjectName[];
  isOpen: boolean;
  onToggle: () => void;
};

type PartEditorProps = Omit<PartRowProps, "isOpen" | "onToggle"> & {
  onDone: () => void;
};

function PartEditor({
  part,
  projectId,
  destinations,
  onDone,
}: PartEditorProps) {
  const { say, remove } = useUndo();
  const path = usePathname();
  const savedMinutes = Math.round(part.seconds / 60);
  const [minutes, setMinutes] = useState(savedMinutes);
  const [showAll, setShowAll] = useState(false);
  const [isPending, startTransition] = useTransition();
  const seconds = minutes * 60;
  const choices = showAll ? destinations : destinations.slice(0, MAX_CHOICES);

  function run(action: () => Promise<void>, errorText: string) {
    startTransition(async () => {
      try {
        await action();
      } catch {
        say({ text: errorText });
      }
    });
  }

  function changeDuration() {
    run(async () => {
      await changeWorkSessionDuration(part.id, seconds);
      onDone();
      say({
        text: `A parte agora tem ${formatDuration(seconds)}`,
        undo: () => changeWorkSessionDuration(part.id, part.seconds),
      });
    }, "Não foi possível acertar o tempo. Tente novamente.");
  }

  function move(destination: ProjectName | null) {
    run(async () => {
      await moveWorkSession(part.id, destination?.id ?? null);
      onDone();
      say({
        text: destination
          ? `Foi para ${destination.name}`
          : "A parte ficou sem projeto",
        undo: () => moveWorkSession(part.id, projectId),
      });
    }, "Não foi possível mover a parte. Tente novamente.");
  }

  return (
    <div className={styles.editor}>
      <h3>Acertar o tempo</h3>
      <DurationStepper minutes={minutes} step={5} onChange={setMinutes} />
      {minutes !== savedMinutes && (
        <button
          type="button"
          className={styles.confirm}
          disabled={isPending || seconds < 60 || seconds > MAX_PART_SECONDS}
          onClick={changeDuration}
        >
          {seconds > MAX_PART_SECONDS
            ? "O máximo é 24 horas"
            : "Guardar este tempo"}
        </button>
      )}

      {(destinations.length > 0 || projectId !== null) && (
        <>
          <h3>{projectId ? "Era de outro projeto?" : "De qual projeto é?"}</h3>
          <div className={styles.pills}>
            {choices.map((project) => (
              <button
                key={project.id}
                type="button"
                disabled={isPending}
                onClick={() => move(project)}
              >
                {project.name}
              </button>
            ))}
            {projectId !== null && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => move(null)}
              >
                Sem projeto
              </button>
            )}
          </div>
          {choices.length < destinations.length && (
            <button
              type="button"
              className={styles.link}
              onClick={() => setShowAll(true)}
            >
              Ver todos os projetos
            </button>
          )}
        </>
      )}

      <button
        type="button"
        className={styles.dangerLink}
        disabled={isPending}
        onClick={() => {
          // Closed, in case it comes back.
          onDone();
          remove({
            id: part.id,
            path,
            text: "Parte apagada",
            errorText: "Não foi possível apagar a parte. Tente novamente.",
            commit: () => deleteWorkSession(part.id),
          });
        }}
      >
        Apagar esta parte
      </button>
    </div>
  );
}

/** A part drawn as a row of crochet. Tapping it opens what can be changed. */
export function PartRow({ isOpen, onToggle, ...editor }: PartRowProps) {
  const { part } = editor;
  const editorId = useId();
  const duration = formatDuration(part.seconds);
  const endedAt = formatDateTime(part.endedAt);

  return (
    <li className={isOpen ? styles.partOpen : styles.part}>
      <button
        type="button"
        className={styles.partButton}
        aria-label={`Parte de ${duration}, ${endedAt}`}
        aria-expanded={isOpen}
        aria-controls={editorId}
        onClick={onToggle}
      >
        <span className={styles.partInfo}>
          <Stitches seconds={part.seconds} />
          <small>{endedAt}</small>
        </span>
        <span className={styles.partTime}>
          {duration}
          <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
            <path d="M1 1.5 L6 6.5 L11 1.5" />
          </svg>
        </span>
      </button>
      <div id={editorId}>
        {isOpen && (
          // A new duration from the server starts the form again.
          <PartEditor key={part.seconds} {...editor} onDone={onToggle} />
        )}
      </div>
    </li>
  );
}
