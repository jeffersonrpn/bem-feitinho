import { redirect } from "next/navigation";
import { z } from "zod";

import { getCalculationHistory } from "@/app/actions/calculator";
import { PriceScreen } from "@/components/Price/PriceScreen";
import { calculators } from "@/domain/calculators";
import {
  getCalculatorIdFromRouteSegment,
  getCalculatorRouteSegment,
} from "@/domain/calculators/routes";
import { loadCalculatorProjects, loadParts } from "@/lib/projects";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PricePage({
  params,
  searchParams,
}: {
  params: Promise<{ calculatorId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const segment = (await params).calculatorId;
  const calculatorId = getCalculatorIdFromRouteSegment(
    segment,
    calculators.map((calculator) => calculator.id),
  );

  if (!calculatorId) {
    redirect("/calculadora");
  }

  if (segment !== getCalculatorRouteSegment(calculatorId)) {
    redirect(`/calculadora/${getCalculatorRouteSegment(calculatorId)}`);
  }

  const projectId = z.guid().safeParse((await searchParams).projeto).data;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [projects, looseParts, history] = user
    ? await Promise.all([
        loadCalculatorProjects(supabase, calculatorId, projectId),
        loadParts(supabase, null),
        // Without the history the price is still useful.
        getCalculationHistory(calculatorId).catch(() => undefined),
      ])
    : [[], [], []];

  return (
    <PriceScreen
      // The answers belong to one type of work and one project.
      key={`${calculatorId} ${projectId}`}
      calculatorId={calculatorId}
      // The one the person came from is the first of them.
      projects={projects.toSorted(
        (a, b) => Number(b.id === projectId) - Number(a.id === projectId),
      )}
      looseParts={looseParts}
      initialProjectId={projectId}
      history={history}
      isAuthenticated={Boolean(user)}
    />
  );
}
