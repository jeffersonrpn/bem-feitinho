"use client";

import { useState } from "react";

import { useUndo } from "@/components/Undo/UndoProvider";
import {
  formatDuration,
  type WorkSession,
} from "@/domain/calculators/work-time";

import { AddPart } from "./AddPart";
import { PartRow, type ProjectName } from "./PartRow";
import styles from "./projects.module.css";

type PartListProps = {
  /** The parts still on the screen, without the ones being deleted. */
  parts: WorkSession[];
  /** Null for the parts without a project. */
  projectId: string | null;
  projects: ProjectName[];
};

/** The work time: its total, and one row of crochet for each part. */
export function PartList({ parts, projectId, projects }: PartListProps) {
  const { removedIds } = useUndo();
  const [openId, setOpenId] = useState<string>();
  const total = parts.reduce((sum, part) => sum + part.seconds, 0);
  const destinations = projects.filter(
    ({ id }) => id !== projectId && !removedIds.includes(id),
  );

  return (
    <section className={styles.work}>
      <div className={styles.workTop}>
        <h2>{formatDuration(total)}</h2>
        {parts.length > 0 && (
          <span>
            {parts.length === 1 ? "1 parte" : `${parts.length} partes`}, 1
            ponto = 15 min
          </span>
        )}
      </div>
      {parts.length === 0 ? (
        <p className={styles.empty}>
          {projectId
            ? "O tempo que você cronometrar aparece aqui."
            : "Todas as partes já têm projeto."}
        </p>
      ) : (
        <ul className={styles.parts}>
          {parts.map((part) => (
            <PartRow
              key={part.id}
              part={part}
              projectId={projectId}
              destinations={destinations}
              isOpen={part.id === openId}
              onToggle={() =>
                setOpenId(part.id === openId ? undefined : part.id)
              }
            />
          ))}
        </ul>
      )}
      <AddPart projectId={projectId} />
    </section>
  );
}
