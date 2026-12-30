import { redirect } from "next/navigation";

/** The result is now part of the price screen. Old links still work. */
export default async function CalculatorResultPage({
  params,
}: {
  params: Promise<{ calculatorId: string }>;
}) {
  redirect(`/calculadora/${encodeURIComponent((await params).calculatorId)}`);
}
