"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  deleteProject,
  finishProject,
  reopenProject,
} from "@/app/actions/projects";
import { useUndo } from "@/components/Undo/UndoProvider";
import { calculators } from "@/domain/calculators";
import type { WorkSession } from "@/domain/calculators/work-time";
import { formatDate } from "@/lib/format";

import { PartList } from "./PartList";
import type { ProjectName as Destination } from "./PartRow";
import { ProjectName } from "./ProjectName";
import { ProjectPrice, type ProjectPrices } from "./ProjectPrice";
import styles from "./projects.module.css";

type ProjectScreenProps = {
  project: {
    id: string;
    name: string;
    calculatorId: string;
    finishedAt: string | null;
  };
  prices: ProjectPrices;
  parts: WorkSession[];
  /** Every project, because a part can go to any of them. */
  projects: Destination[];
};

export function ProjectScreen({
  project,
  prices,
  parts,
  projects,
}: ProjectScreenProps) {
  const router = useRouter();
  const { removedIds, say, remove } = useUndo();
  const [isPending, startTransition] = useTransition();
  const visibleParts = parts.filter((part) => !removedIds.includes(part.id));
  const kind = calculators.find((item) => item.id === project.calculatorId)
    ?.name ?? "Feito à mão";

  function finish() {
    startTransition(async () => {
      try {
        await finishProject(project.id);
        say({
          text: `${project.name} ficou pronto!`,
          undo: () => reopenProject(project.id),
        });
        startTransition(() => router.push("/"));
      } catch {
        say({ text: "Não foi possível concluir o projeto. Tente novamente." });
      }
    });
  }

  function reopen() {
    startTransition(async () => {
      try {
        await reopenProject(project.id);
      } catch {
        say({ text: "Não foi possível reabrir o projeto. Tente novamente." });
      }
    });
  }

  function handleDelete() {
    remove({
      id: project.id,
      path: "/",
      text: visibleParts.length > 0
        ? `${project.name} foi excluído. As partes ficam sem projeto.`
        : `${project.name} foi excluído`,
      errorText: "Não foi possível excluir o projeto. Tente novamente.",
      commit: () => deleteProject(project.id),
    });
    router.replace("/");
  }

  return (
    <main className={styles.page}>
      <div className={styles.top}>
        <p className={styles.kind}>
          {kind},{" "}
          {project.finishedAt
            ? `pronto desde ${formatDate(project.finishedAt)}`
            : "na mesa"}
          . Toque no nome para mudar.
        </p>
        <ProjectName projectId={project.id} name={project.name} />
      </div>
      <div className={styles.side}>
        <ProjectPrice
          projectId={project.id}
          calculatorId={project.calculatorId}
          prices={prices}
          workedSeconds={visibleParts.reduce(
            (total, part) => total + part.seconds,
            0,
          )}
        />
      </div>
      <PartList
        parts={visibleParts}
        projectId={project.id}
        projects={projects}
      />
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.finish}
          disabled={isPending}
          onClick={project.finishedAt ? reopen : finish}
        >
          {project.finishedAt ? "Voltar para a mesa" : "Terminei!"}
        </button>
        <button
          type="button"
          className={styles.dangerLink}
          disabled={isPending}
          onClick={handleDelete}
        >
          Excluir projeto
        </button>
      </div>
    </main>
  );
}
