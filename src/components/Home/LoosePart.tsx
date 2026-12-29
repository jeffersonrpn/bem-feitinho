"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button, Snackbar } from "@mui/material";

import { moveWorkSession } from "@/app/actions/work-sessions";
import { formatDuration, type WorkSession } from "@/domain/calculators/work-time";
import { formatDateTime } from "@/lib/format";

import styles from "./home.module.css";

/** More projects than this would push the rest of the page away. */
const MAX_CHOICES = 6;

type LoosePartProps = {
  /** The most recent part without a project. */
  part?: WorkSession;
  count: number;
  projects: { id: string; name: string }[];
};

/**
 * Asks which project a part belongs to. It stays on the page without a part,
 * because the notice with "Desfazer" outlives the last one.
 */
export function LoosePart({ part, count, projects }: LoosePartProps) {
  const [notice, setNotice] = useState<{ text: string; undoId?: string }>();
  const [isNoticeOpen, setIsNoticeOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const choices = projects.slice(0, MAX_CHOICES);

  function move(
    partId: string,
    projectId: string | null,
    success: { text: string; undoId?: string },
  ) {
    startTransition(async () => {
      try {
        await moveWorkSession(partId, projectId);
        setNotice(success);
      } catch {
        setNotice({ text: "Não foi possível mover a parte. Tente novamente." });
      }
      setIsNoticeOpen(true);
    });
  }

  return (
    <>
      {part && (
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
                  onClick={() =>
                    move(part.id, project.id, {
                      text: `Foi para ${project.name}`,
                      undoId: part.id,
                    })
                  }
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
      )}
      <Snackbar
        open={isNoticeOpen}
        autoHideDuration={8000}
        onClose={(_, reason) => {
          if (reason !== "clickaway") setIsNoticeOpen(false);
        }}
        message={notice?.text}
        action={
          notice?.undoId && (
            <Button
              color="secondary"
              disabled={isPending}
              onClick={() =>
                move(notice.undoId!, null, { text: "A parte voltou" })
              }
            >
              Desfazer
            </Button>
          )
        }
        sx={{ bottom: { xs: 104, sm: 104 } }}
      />
    </>
  );
}
