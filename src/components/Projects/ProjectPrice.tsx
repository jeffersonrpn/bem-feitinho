import Link from "next/link";

import { calculators } from "@/domain/calculators";
import { getCalculatorRouteSegment } from "@/domain/calculators/routes";
import {
  formatDuration,
  getPricedSeconds,
} from "@/domain/calculators/work-time";
import { formatDate, formatMoney } from "@/lib/format";

import styles from "./projects.module.css";

export type ProjectPrices = {
  id: string;
  adjusted_total: number;
  input_snapshot: Record<string, unknown>;
  created_at: string;
}[];

type ProjectPriceProps = {
  projectId: string;
  calculatorId: string;
  /** The newest first, which is the one that counts. */
  prices: ProjectPrices;
  workedSeconds: number;
};

function compareTime(pricedSeconds: number, workedSeconds: number) {
  if (workedSeconds === 0) {
    return `Feito com ${formatDuration(pricedSeconds)}. Falta cronometrar para comparar.`;
  }

  const difference = workedSeconds - pricedSeconds;

  return Math.abs(difference) < 60
    ? "Feito com o tempo certinho."
    : `O trabalho tem ${formatDuration(Math.abs(difference))} a ${difference > 0 ? "mais" : "menos"} que o preço.`;
}

export function ProjectPrice({
  projectId,
  calculatorId,
  prices,
  workedSeconds,
}: ProjectPriceProps) {
  const calculator = calculators.find((item) => item.id === calculatorId);
  const priceHref = calculator &&
    `/calculadora/${getCalculatorRouteSegment(calculator.id)}?projeto=${projectId}`;
  const [price] = prices;

  if (!price) {
    return priceHref ? (
      <Link href={priceHref} className={styles.noPrice}>
        Quanto cobrar por este?
      </Link>
    ) : null;
  }

  const pricedSeconds = calculator?.workTime &&
    getPricedSeconds(calculator.workTime, price.input_snapshot);

  return (
    <section className={styles.price} aria-label="Preço">
      <div className={styles.priceTop}>
        <strong>{formatMoney(price.adjusted_total)}</strong>
        {priceHref && <Link href={priceHref}>Refazer</Link>}
      </div>
      {pricedSeconds !== undefined && (
        <p>{compareTime(pricedSeconds, workedSeconds)}</p>
      )}
      <details>
        <summary>
          {prices.length === 1
            ? "Ver o preço guardado"
            : `Ver os ${prices.length} preços guardados`}
        </summary>
        {prices.map((item) => (
          <Link key={item.id} href={`/historico/${item.id}`}>
            <span>{formatDate(item.created_at)}</span>
            <span>{formatMoney(item.adjusted_total)}</span>
          </Link>
        ))}
      </details>
    </section>
  );
}
