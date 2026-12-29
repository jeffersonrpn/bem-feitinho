"use client";

import { useState, useTransition } from "react";
import { Alert, Button } from "@mui/material";

import { createProject } from "@/app/actions/projects";
import { calculators } from "@/domain/calculators";

import styles from "./home.module.css";

export function NewProject() {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  function handleSubmit(form: FormData) {
    const name = String(form.get("name")).trim();

    if (!name) {
      setError("Informe um nome para o projeto.");
      return;
    }

    setError(undefined);
    startTransition(async () => {
      try {
        await createProject(name, String(form.get("calculator")));
        setIsOpen(false);
      } catch {
        setError("Não foi possível criar o projeto. Tente novamente.");
      }
    });
  }

  if (!isOpen) {
    return (
      <button
        type="button"
        className={styles.newProject}
        onClick={() => {
          setError(undefined);
          setIsOpen(true);
        }}
      >
        + Novo projeto
      </button>
    );
  }

  return (
    <form
      className={styles.newProjectForm}
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit(new FormData(event.currentTarget));
      }}
    >
      <label className={styles.nameLabel}>
        Como vai se chamar?
        <input
          autoFocus
          name="name"
          maxLength={120}
          autoComplete="off"
          placeholder="Ex.: Tapete da sala"
          className={styles.nameInput}
        />
      </label>
      <fieldset className={styles.chips}>
        <legend className={styles.hidden}>Tipo de trabalho</legend>
        {calculators.map((calculator) => (
          <label key={calculator.id} className={styles.choice}>
            <input
              type="radio"
              name="calculator"
              value={calculator.id}
              defaultChecked={calculator.id === "crochet"}
            />
            <span>{calculator.name}</span>
          </label>
        ))}
      </fieldset>
      {error && <Alert severity="error">{error}</Alert>}
      <div className={styles.formActions}>
        <Button
          type="button"
          disabled={isPending}
          onClick={() => setIsOpen(false)}
        >
          Cancelar
        </Button>
        <Button type="submit" variant="contained" disabled={isPending}>
          {isPending ? "Aguarde..." : "Pôr na mesa"}
        </Button>
      </div>
    </form>
  );
}
