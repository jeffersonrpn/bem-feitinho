import Link from "next/link";
import { Alert, Container } from "@mui/material";

import { Removable } from "@/components/Undo/UndoProvider";
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";
import { formatDuration } from "@/domain/calculators/work-time";
import { formatDate, formatMoney } from "@/lib/format";
import type { SupabaseClient } from "@/lib/projects";

import { LoosePart } from "./LoosePart";
import { NewProject } from "./NewProject";
import { ResumePendingCalculation } from "./ResumePendingCalculation";
import { Stitches } from "./Stitches";
import styles from "./home.module.css";

type WorkTableProps = {
  supabase: SupabaseClient;
  /** The list that starts open: "prontos" or "precos". */
  open?: string | string[];
};

/** The home page of a signed-in person: their projects and loose ends. */
export async function WorkTable({ supabase, open }: WorkTableProps) {
  const [projects, prices, parts] = await Promise.all([
    supabase
      .from("project_summaries")
      .select("id, name, calculator_id, finished_at, total_seconds")
      .order("last_used_at", { ascending: false }),
    supabase
      .from("calculations")
      .select("id, project_id, project_name, adjusted_total, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("work_sessions")
      .select("id, seconds, ended_at", { count: "exact" })
      .is("project_id", null)
      .order("ended_at", { ascending: false })
      .limit(1),
  ]);

  const failed = Boolean(projects.error || prices.error || parts.error);
  const current = projects.data?.filter((item) => !item.finished_at) ?? [];
  const finished = projects.data?.filter((item) => item.finished_at) ?? [];
  const loosePrices = prices.data?.filter((item) => !item.project_id) ?? [];
  const loosePart = parts.data?.[0];

  // Most people only do one type of work, so the price starts with the last one.
  const priceType = projects.data?.[0]?.calculator_id ?? "crochet";

  // The prices come newest first, and the newest one is the one that counts.
  const priceOf = (projectId: string) =>
    prices.data?.find((item) => item.project_id === projectId)?.adjusted_total;

  return (
    <Container maxWidth="md" className={styles.page}>
      <ResumePendingCalculation />
      <h1 className={styles.title}>Na sua mesa</h1>

      {failed && (
        <Alert severity="error">
          Não foi possível carregar tudo. Atualize a página para tentar de novo.
        </Alert>
      )}

      {projects.data && current.length === 0 && (
        <p className={styles.empty}>
          A mesa está vazia. Crie um projeto para somar o tempo de trabalho.
        </p>
      )}

      <div className={styles.projects}>
        {current.map((project) => {
          const price = priceOf(project.id);

          return (
            <Removable key={project.id} id={project.id}>
              <Link
                href={`/projetos/${project.id}`}
                className={styles.project}
              >
                <span className={styles.projectTop}>
                  <h2>{project.name}</h2>
                  {price !== undefined && (
                    <span className={styles.price}>{formatMoney(price)}</span>
                  )}
                </span>
                <Stitches seconds={project.total_seconds} />
                <span className={styles.time}>
                  {project.total_seconds > 0
                    ? `${formatDuration(project.total_seconds)} de trabalho`
                    : "Ainda não começou"}
                </span>
              </Link>
            </Removable>
          );
        })}
        <NewProject />
      </div>

      {loosePart && (
        <LoosePart
          part={{
            id: loosePart.id,
            seconds: loosePart.seconds,
            endedAt: loosePart.ended_at,
          }}
          count={parts.count ?? 0}
          projects={current.map(({ id, name }) => ({ id, name }))}
        />
      )}

      {finished.length > 0 && (
        <details className={styles.more} open={open === "prontos"}>
          <summary>Projetos prontos ({finished.length})</summary>
          {finished.map((project) => (
            <Removable key={project.id} id={project.id}>
              <Link href={`/projetos/${project.id}`}>
                <h2>{project.name}</h2>
                <span>{formatDuration(project.total_seconds)}</span>
              </Link>
            </Removable>
          ))}
        </details>
      )}

      {loosePrices.length > 0 && (
        <details className={styles.more} open={open === "precos"}>
          <summary>Preços sem projeto ({loosePrices.length})</summary>
          {loosePrices.map((item) => (
            <Link key={item.id} href={`/historico/${item.id}`}>
              <span>
                <h2>{item.project_name}</h2>
                <small>{formatDate(item.created_at)}</small>
              </span>
              <span>{formatMoney(item.adjusted_total)}</span>
            </Link>
          ))}
        </details>
      )}

      <div className={styles.dock}>
        <Link
          href={`/calculadora/${getCalculatorRouteSegment(priceType)}`}
          className={styles.mainAction}
        >
          Quanto cobrar?
        </Link>
      </div>
    </Container>
  );
}
