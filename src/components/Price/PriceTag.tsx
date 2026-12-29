"use client";

import { useState } from "react";

import type { CalculatorConfig } from "@/domain/calculators/types";
import { formatMoney, parseMoney } from "@/lib/format";

import { getSumRows, type Estimate } from "./estimate";
import styles from "./price.module.css";

type PriceTagProps = {
  calculator: CalculatorConfig;
  estimate: Estimate;
  hasHistory: boolean;
  /** Price typed by the person, in cents. */
  ownPrice: number | null;
  onOwnPriceChange: (cents: number | null) => void;
  saveLabel: string;
  isSaving: boolean;
  onSave: () => void;
  error?: string;
};

function getMissingText(calculator: CalculatorConfig, fieldIds: string[]) {
  const needsEffort = fieldIds.includes("complexity");
  const needsTime = fieldIds.some((id) => id !== "complexity");

  if (needsEffort && needsTime) {
    return "Diga o tempo e o trabalho que deu";
  }

  if (needsEffort) {
    return "Escolha quanto trabalho deu";
  }

  return calculator.workTime?.type === "sessions"
    ? "Diga as sessões e as horas"
    : "Diga o tempo de trabalho";
}

function Hole() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <path d="M13 13C4 8 2 2 9 0" fill="none" stroke="#D45F56" strokeWidth="2.5" />
      <circle cx="13" cy="14" r="6" fill="#FBF4DF" stroke="#B98419" strokeWidth="2.5" />
    </svg>
  );
}

/** The price, always in sight, with how it was made and the save button. */
export function PriceTag({
  calculator,
  estimate,
  hasHistory,
  ownPrice,
  onOwnPriceChange,
  saveLabel,
  isSaving,
  onSave,
  error,
}: PriceTagProps) {
  const [isSumOpen, setIsSumOpen] = useState(false);
  // The text while the person types. The formatted price shows the rest.
  const [draft, setDraft] = useState<string>();

  if (estimate.status !== "ready") {
    return (
      <footer className={styles.tag} aria-live="polite">
        <p className={styles.missing}>
          <Hole />
          {estimate.status === "missing"
            ? getMissingText(calculator, estimate.fieldIds)
            : estimate.message}
        </p>
      </footer>
    );
  }

  const { result } = estimate;
  const { breakdown, contextScore, timeMultiplier } = result;
  const hasCosts = breakdown.materials > 0 || breakdown.indirectCosts > 0;

  return (
    <footer className={styles.tag}>
      {isSumOpen && (
        <div id="price-sum" className={styles.sum}>
          <dl>
            {getSumRows(calculator, result).map((row) => (
              <div key={row.id}>
                <dt>{row.label}</dt>
                <dd>{formatMoney(row.amount)}</dd>
              </div>
            ))}
          </dl>
          <p>
            {breakdown.referenceLaborUnitKind === "base"
              ? "Seu trabalho parte de "
              : "Sua hora parte de "}
            {formatMoney(
              breakdown.referenceLaborUnit ?? breakdown.referenceHourlyRate,
            )}
            {breakdown.referenceRateSource === "history"
              ? `, pela média de ${breakdown.referenceRateSamples} ${breakdown.referenceRateSamples === 1 ? "preço seu" : "preços seus"}.`
              : ", o valor inicial do app."}
          </p>
          {timeMultiplier !== undefined && (
            <p>
              O tempo multiplica o preço por{" "}
              {timeMultiplier.toLocaleString("pt-BR", {
                maximumFractionDigits: 2,
              })}
              {hasCosts && ", inclusive os materiais e os outros custos"}.
            </p>
          )}
          {contextScore?.status === "available" && (
            <p>
              Em {contextScore.peerCount} trabalhos parecidos, você cobrou em
              média {formatMoney(contextScore.meanPrice)}.
            </p>
          )}
          {!hasHistory && (
            <p>Não foi possível comparar com os seus outros preços.</p>
          )}
        </div>
      )}

      <div className={styles.total}>
        <Hole />
        <input
          aria-label="Preço. Toque para digitar o seu"
          inputMode="decimal"
          autoComplete="off"
          value={draft ?? formatMoney(ownPrice ?? result.total)}
          onChange={(event) => {
            const cents = parseMoney(event.target.value);
            setDraft(event.target.value);
            onOwnPriceChange(cents === result.total ? null : cents);
          }}
          onBlur={() => setDraft(undefined)}
        />
        <button
          type="button"
          className={styles.tagLink}
          aria-expanded={isSumOpen}
          aria-controls="price-sum"
          onClick={() => setIsSumOpen(!isSumOpen)}
        >
          {isSumOpen ? "Fechar a conta" : "Ver a conta"}
        </button>
      </div>

      {ownPrice !== null && (
        <button
          type="button"
          className={styles.tagLink}
          onClick={() => {
            setDraft(undefined);
            onOwnPriceChange(null);
          }}
        >
          Voltar para o sugerido, {formatMoney(result.total)}
        </button>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <button type="button" className={styles.save} disabled={isSaving} onClick={onSave}>
        {isSaving ? "Guardando..." : saveLabel}
      </button>
    </footer>
  );
}
