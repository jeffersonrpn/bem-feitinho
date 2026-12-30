"use client";

import { useTransition } from "react";
import Link from "next/link";

import { moveWorkSession } from "@/app/actions/work-sessions";
import { useUndo } from "@/components/Undo/UndoProvider";
import { formatDuration, type WorkSession } from "@/domain/calculators/work-time";
import { formatDateTime } from "@/lib/format";

import styles from "./home.module.css";

/** More projects than this would push the rest of the page away. */
const MAX_CHOICES = 6;

type LoosePartProps = {
  /** The most recent part without a project. */
  part: WorkSession;
  count: number;
  projects: { id: string; name: string }[];
};

/** Asks which project a part belongs to. */
export function LoosePart({ part, count, projects }: LoosePartProps) {
  const { removedIds, say } = useUndo();
  const [isPending, startTransition] = useTransition();
  const choices = projects
    .filter((project) => !removedIds.includes(project.id))
    .slice(0, MAX_CHOICES);

  function move(project: { id: string; name: string }) {
    startTransition(async () => {
      try {
        await moveWorkSession(part.id, project.id);
        say({
          text: `Foi para ${project.name}`,
          undo: () => moveWorkSession(part.id, null),
        });
      } catch {
        say({ text: "Não foi possível mover a parte. Tente novamente." });
      }
    });
  }

  return (
    <section className={styles.loose}>
      <h2>{formatDuration(part.seconds)} sem projeto. De qual é?</h2>
      <p>{formatDateTime(part.endedAt)}</p>
      {choices.length > 0 && (
        <div className={styles.chips}>
          {choices.map((project) => (
            <button
              key={project.id}
              type="button"
              className={styles.chip}
              disabled={isPending}
              onClick={() => move(project)}
            >
              {project.name}
            </button>
          ))}
        </div>
      )}
      <Link href="/projetos/sem-projeto" className={styles.textLink}>
        {count === 1 ? "Ver esta parte" : `Ver as ${count} partes`}
      </Link>
    </section>
  );
}
