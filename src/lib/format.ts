/** The server and the browser must agree on the time zone. */
const TIME_ZONE = "America/Sao_Paulo";

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeZone: TIME_ZONE,
  }).format(new Date(value));
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

/** Reads a price typed in reais, such as "1.234,50". Null means no price. */
export function parseMoney(text: string) {
  const digits = text.replace(/[^\d.,]/g, "");
  // Without a comma, a point before one or two last digits is the decimal one.
  const normalized = !digits.includes(",") && /^\d+\.\d{1,2}$/.test(digits)
    ? digits
    : digits.replaceAll(".", "").replace(",", ".");
  const value = Math.round(Number(normalized) * 100);

  return Number.isFinite(value) && value > 0 ? value : null;
}
