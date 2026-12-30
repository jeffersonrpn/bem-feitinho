"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { savePrice } from "@/app/actions/calculator";
import { calculators } from "@/domain/calculators";
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";
import type {
  CalculatorConfig,
  HistoricalCalculation,
} from "@/domain/calculators/types";
import {
  formatDuration,
  getWorkTimeValues,
  type WorkSession,
} from "@/domain/calculators/work-time";
import {
  PENDING_CALCULATION_KEY,
  type PriceToSave,
} from "@/lib/pending-calculation";
import { formatDateTime } from "@/lib/format";
import type { CalculatorProject } from "@/lib/projects";
import { signInWithGoogle } from "@/lib/supabase/sign-in";

import { ComplexityField } from "./ComplexityField";
import { estimatePrice, readSavedInput, type Answers } from "./estimate";
import { ExtraFields } from "./ExtraFields";
import { PriceTag } from "./PriceTag";
import { WorkTimeFields } from "./WorkTimeFields";
import styles from "./price.module.css";

type PriceScreenProps = {
  calculatorId: string;
  projects: CalculatorProject[];
  /** Timed parts without a project. */
  looseParts: WorkSession[];
  initialProjectId?: string;
  /** Undefined when the history could not be loaded. */
  history?: HistoricalCalculation[];
  isAuthenticated: boolean;
};

/** What a project already tells: its last price and the timed work. */
function getProjectAnswers(
  calculator: CalculatorConfig,
  project: CalculatorProject,
): Answers {
  return {
    ...(project.lastInput && readSavedInput(calculator, project.lastInput)),
    ...(calculator.workTime && getWorkTimeValues(calculator.workTime, project)),
  };
}

export function PriceScreen({
  calculatorId,
  projects,
  looseParts,
  initialProjectId,
  history,
  isAuthenticated,
}: PriceScreenProps) {
  const router = useRouter();
  const calculator = calculators.find((item) => item.id === calculatorId)!;
  const [project, setProject] = useState(() =>
    projects.find((item) => item.id === initialProjectId),
  );
  const [answers, setAnswers] = useState<Answers>(() =>
    project ? getProjectAnswers(calculator, project) : {},
  );
  const [ownPrice, setOwnPrice] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [partIds, setPartIds] = useState<string[]>([]);
  const [needsName, setNeedsName] = useState(false);
  const [error, setError] = useState<string>();
  const [isSaving, startSaving] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);

  const estimate = estimatePrice(calculator, answers, history);
  const optionalFields = calculator.fields.filter((field) => !field.required);
  const change = (values: Answers) =>
    setAnswers((current) => ({ ...current, ...values }));

  function chooseProject(next?: CalculatorProject) {
    if (next?.id === project?.id) {
      return;
    }

    setProject(next);
    setPartIds([]);
    setOwnPrice(null);
    setError(undefined);
    setAnswers((current) => {
      if (!next) {
        return {};
      }

      // Answers given before choosing the project are still about this work.
      const kept = project || next.lastInput ? {} : current;
      return { ...kept, ...getProjectAnswers(calculator, next) };
    });
  }

  function togglePart(partId: string) {
    const ids = partIds.includes(partId)
      ? partIds.filter((id) => id !== partId)
      : [...partIds, partId];
    const parts = looseParts.filter((part) => ids.includes(part.id));

    setPartIds(ids);

    if (calculator.workTime && parts.length > 0) {
      change(
        getWorkTimeValues(calculator.workTime, {
          totalSeconds: parts.reduce((total, part) => total + part.seconds, 0),
          partCount: parts.length,
        }),
      );
    }
  }

  function handleSave() {
    if (estimate.status !== "ready") {
      return;
    }

    const projectName = project?.name ?? name.trim();

    if (!projectName) {
      setNeedsName(true);
      nameRef.current?.focus();
      return;
    }

    const price: PriceToSave = {
      calculatorId,
      values: estimate.values,
      adjustedTotal: (ownPrice ?? estimate.result.total) / 100,
      priceSource: ownPrice === null ? "calculator" : "manual",
      projectName,
      projectId: project?.id,
    };

    setError(undefined);
    startSaving(async () => {
      try {
        if (isAuthenticated) {
          const projectId = await savePrice(price);
          // Keeps the button busy until the project opens.
          startSaving(() => router.push(`/projetos/${projectId}`));
          return;
        }

        // The home page finishes saving it after the login.
        sessionStorage.setItem(PENDING_CALCULATION_KEY, JSON.stringify(price));
        await signInWithGoogle();
      } catch {
        sessionStorage.removeItem(PENDING_CALCULATION_KEY);
        setError("Não foi possível guardar o preço. Tente novamente.");
      }
    });
  }

  const timedSeconds = project?.totalSeconds ?? 0;

  return (
    <form
      noValidate
      className={styles.screen}
      // The Enter key of a field must not save the price.
      onSubmit={(event) => event.preventDefault()}
    >
      <div className={styles.questions}>
        <div className={styles.top}>
          <h1>Quanto cobrar?</h1>
          <nav aria-label="Tipo de trabalho" className={styles.types}>
            {calculators.map((item) => (
              <Link
                key={item.id}
                href={`/calculadora/${getCalculatorRouteSegment(item.id)}`}
                aria-current={item.id === calculatorId ? "page" : undefined}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        {projects.length > 0 && (
          <div role="group" aria-label="De qual projeto" className={styles.projects}>
            <button
              type="button"
              aria-pressed={!project}
              onClick={() => chooseProject()}
            >
              Outra coisa
            </button>
            {projects.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === project?.id}
                onClick={() => chooseProject(item)}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}

        {!project && (
          <div className={styles.name}>
            <label htmlFor="project-name">O que você fez?</label>
            <input
              ref={nameRef}
              id="project-name"
              maxLength={120}
              autoComplete="off"
              placeholder={
                calculatorId === "tattoo"
                  ? "Ex.: Floral da Ana"
                  : "Ex.: Chaveiro de abelhinha"
              }
              value={name}
              aria-invalid={needsName}
              aria-describedby={needsName ? "project-name-error" : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setNeedsName(false);
              }}
            />
            {needsName && (
              <p id="project-name-error" role="alert" className={styles.error}>
                Dê um nome para guardar.
              </p>
            )}
          </div>
        )}

        {calculator.workTime && (
          <section>
            <h2>Tempo de trabalho</h2>
            <WorkTimeFields
              config={calculator.workTime}
              answers={answers}
              onChange={(values) => {
                // A typed time is no longer the sum of the chosen parts.
                setPartIds([]);
                change(values);
              }}
            />
            {!project && looseParts.length > 0 && (
              <>
                <p className={styles.note} id="loose-parts">
                  Ou some o que o cronômetro marcou sem projeto:
                </p>
                <div
                  role="group"
                  aria-labelledby="loose-parts"
                  className={styles.parts}
                >
                  {looseParts.map((part) => (
                    <button
                      key={part.id}
                      type="button"
                      aria-pressed={partIds.includes(part.id)}
                      onClick={() => togglePart(part.id)}
                    >
                      {formatDuration(part.seconds)}{" "}
                      <small>{formatDateTime(part.endedAt)}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
            {timedSeconds > 0 && (
              <p className={styles.note}>
                O cronômetro marcou {formatDuration(timedSeconds)}
              </p>
            )}
          </section>
        )}

        <ComplexityField
          value={answers.complexity as number | undefined}
          onChange={(complexity) => change({ complexity })}
        />

        <ExtraFields
          fields={optionalFields}
          answers={answers}
          onChange={change}
          onRemove={(fieldId) =>
            setAnswers((current) => {
              const next = { ...current };
              delete next[fieldId];
              return next;
            })
          }
        />
      </div>

      <PriceTag
        calculator={calculator}
        estimate={estimate}
        hasHistory={history !== undefined}
        ownPrice={ownPrice}
        onOwnPriceChange={setOwnPrice}
        saveLabel={
          !isAuthenticated
            ? "Entrar com Google e guardar"
            : project
              ? "Guardar no projeto"
              : "Guardar"
        }
        isSaving={isSaving}
        onSave={handleSave}
        error={error}
      />
    </form>
  );
}
