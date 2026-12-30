"use client";

import { useState, useTransition } from "react";

import { renameProject } from "@/app/actions/projects";
import { useUndo } from "@/components/Undo/UndoProvider";

import styles from "./projects.module.css";

/** The name of the project, to change right where it is. */
export function ProjectName({ projectId, name }: { projectId: string; name: string }) {
  const { say } = useUndo();
  // Only while the person types and the new name is being saved.
  const [draft, setDraft] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const text = draft ?? name;

  function save() {
    // The same normalization of a pasted name with line breaks.
    const newName = text.replace(/\s+/g, " ").trim();

    if (!newName || newName === name) {
      setDraft(undefined);
      return;
    }

    startTransition(async () => {
      try {
        await renameProject(projectId, newName);
      } catch {
        say({ text: "Não foi possível mudar o nome. Tente novamente." });
      }
      setDraft(undefined);
    });
  }

  return (
    <>
      <h1 className={styles.hidden}>{name}</h1>
      {/* The copy of the text makes the field as tall as a long name. */}
      <div className={styles.name} data-text={`${text} `}>
        <textarea
          rows={1}
          aria-label="Nome do projeto"
          maxLength={120}
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          readOnly={isPending}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
      </div>
    </>
  );
}
