"use client";

import { useUndo } from "@/components/Undo/UndoProvider";
import type { WorkSession } from "@/domain/calculators/work-time";

import { PartList } from "./PartList";
import type { ProjectName } from "./PartRow";
import styles from "./projects.module.css";

type LoosePartsProps = { parts: WorkSession[]; projects: ProjectName[] };

/** The parts without a project. */
export function LooseParts({ parts, projects }: LoosePartsProps) {
  const { removedIds } = useUndo();

  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <h1 className={styles.title}>Sem projeto</h1>
        <p className={styles.kind}>Toque em uma parte para dizer de qual é.</p>
      </div>
      <PartList
        parts={parts.filter((part) => !removedIds.includes(part.id))}
        projectId={null}
        projects={projects}
      />
    </main>
  );
}
