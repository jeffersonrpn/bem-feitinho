import { notFound } from "next/navigation";
import {
  Button,
  Card,
  CardContent,
  Container,
  Divider,
  Box,
  Stack,
  Typography,
} from "@mui/material";

import { calculators } from "@/domain/calculators";
import type {
  CalculatorField,
  PricingResult,
} from "@/domain/calculators/types";
import { CreateFromCalculationButton } from "@/components/Projects/CreateFromCalculationButton";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { DeleteCalculationButton } from "./DeleteCalculationButton";

export const dynamic = "force-dynamic";

type CalculationDetail = {
  id: string;
  project_name: string;
  project_id: string | null;
  calculator_id: string;
  input_snapshot: Record<string, unknown>;
  adjusted_total: number;
  price_source: "manual" | "calculator";
  created_at: string;
  result_snapshot: PricingResult;
};

function formatMoney(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

function formatInputMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatInputValue(field: CalculatorField, value: unknown): string {
  if (field.type === "select" && typeof value === "string") {
    return field.options?.find((option) => option.id === value)?.label ?? value;
  }

  if (field.type === "fee-list" && Array.isArray(value)) {
    const fees = value.flatMap((fee) => {
      if (
        typeof fee !== "object" ||
        fee === null ||
        !("type" in fee) ||
        !("value" in fee) ||
        (fee.type !== "fixed" && fee.type !== "percentage") ||
        typeof fee.value !== "number"
      ) {
        return [];
      }

      return [fee.type === "fixed"
        ? formatInputMoney(fee.value)
        : `${new Intl.NumberFormat("pt-BR").format(fee.value)}%`];
    });

    return fees.length > 0 ? fees.join(", ") : "Nenhuma taxa";
  }

  if (typeof value === "number") {
    if (field.type === "currency") {
      return formatInputMoney(value);
    }

    const formattedNumber = new Intl.NumberFormat("pt-BR", {
      maximumFractionDigits: 2,
    }).format(value * (field.displayMultiplier ?? 1));

    return field.type === "percentage"
      ? `${formattedNumber}%`
      : formattedNumber;
  }

  return typeof value === "string" ? value : "Não informado";
}

function formatUnknownValue(value: unknown): string {
  if (typeof value === "number") {
    return new Intl.NumberFormat("pt-BR", {
      maximumFractionDigits: 2,
    }).format(value);
  }

  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(formatUnknownValue).join(", ");
  }

  return value === undefined || value === null
    ? "Não informado"
    : String(value);
}

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ calculationId: string }>;
}) {
  const { calculationId } = await params;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    notFound();
  }

  const { data, error } = await supabase
    .from("calculations")
    .select(
      "id, project_name, project_id, calculator_id, input_snapshot, adjusted_total, price_source, created_at, result_snapshot",
    )
    .eq("id", calculationId)
    .single();

  if (error || !data) {
    notFound();
  }

  const calculation = data as CalculationDetail;
  const { breakdown } = calculation.result_snapshot;
  const calculator = calculators.find(
    (item) => item.id === calculation.calculator_id,
  );
  const calculatorName = calculator?.name ?? calculation.calculator_id;
  const inputRows = calculator
    ? calculator.fields.flatMap((field) => {
        const value = calculation.input_snapshot[field.id];
        if (value === undefined || value === null || value === "") {
          return [];
        }

        return [{
          label: field.label,
          value: formatInputValue(field, value),
        }];
      })
    : Object.entries(calculation.input_snapshot).map(([label, value]) => ({
        label,
        value: formatUnknownValue(value),
      }));

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <div>
          <Typography variant="h2">{calculation.project_name}</Typography>
          <Typography color="text.secondary">
            {calculatorName} · {new Intl.DateTimeFormat("pt-BR", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "UTC",
            }).format(new Date(calculation.created_at))}
          </Typography>
        </div>

        {calculation.project_id ? (
          <Button href={`/projetos/${calculation.project_id}`} variant="outlined">
            Ver o projeto deste cálculo
          </Button>
        ) : (
          <CreateFromCalculationButton calculationId={calculation.id} />
        )}

        {calculation.result_snapshot.contextScore?.status === "available" && (
          <Stack spacing={0.25}>
            <Typography variant="body2" color="text.secondary">
              Índice do projeto {new Intl.NumberFormat("pt-BR", {
                signDisplay: "always",
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }).format(calculation.result_snapshot.contextScore.score)} · {calculation.result_snapshot.contextScore.score > 0
                ? "acima"
                : calculation.result_snapshot.contextScore.score < 0
                  ? "abaixo"
                  : "na média"} do conjunto histórico
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Preço-base: {formatMoney(calculation.result_snapshot.contextScore.basePrice)} · referência: {formatMoney(calculation.result_snapshot.contextScore.meanPrice)} em {calculation.result_snapshot.contextScore.peerCount} projetos
            </Typography>
          </Stack>
        )}

        {calculation.result_snapshot.contextScore?.status === "unavailable" && (
          <Typography variant="caption" color="text.secondary">
            Score indisponível; o preço-base não foi calibrado pelo histórico.
          </Typography>
        )}

        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="h5">Dados do trabalho</Typography>
              {inputRows.length > 0 ? inputRows.map((row) => (
                <AttributeRow
                  key={row.label}
                  label={row.label}
                  value={row.value}
                />
              )) : (
                <Typography color="text.secondary">
                  Nenhum atributo registrado neste cálculo.
                </Typography>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="h5">Resumo do preço</Typography>
              <DetailRow label="Mão de obra" value={breakdown.labor} />
              {breakdown.referenceRateSource && (
                <Typography variant="caption" color="text.secondary">
                  {breakdown.referenceLaborUnitKind === "base"
                    ? "Valor base de referência: "
                    : "Taxa de referência: "}
                  {formatMoney(breakdown.referenceLaborUnit ?? breakdown.referenceHourlyRate)}
                  {breakdown.referenceLaborUnitKind === "hour" ? "/h" : ""}
                  {breakdown.referenceRateSource === "history"
                    ? ` · baseada em ${breakdown.referenceRateSamples} preço(s) do histórico`
                    : " · referência inicial, sem amostra válida"}
                </Typography>
              )}
              {typeof calculation.result_snapshot.timeMultiplier === "number" && (
                <Typography variant="caption" color="text.secondary">
                  Fator de tempo aplicado ao preço inteiro: {calculation.result_snapshot.timeMultiplier.toFixed(1)}×
                </Typography>
              )}
              <DetailRow label="Materiais" value={breakdown.materials} />
              <DetailRow label="Custos indiretos" value={breakdown.indirectCosts} />
              <DetailRow label="Taxas" value={breakdown.fees.total} />
              <DetailRow label="Lucro" value={breakdown.profit} />
              <Divider />
              <DetailRow
                label="Preço definido"
                value={calculation.adjusted_total}
                emphasized
              />
              <Typography variant="caption" color="text.secondary">
                {calculation.price_source === "manual"
                  ? "Preço digitado por você"
                  : "Preço sugerido pela calculadora"}
              </Typography>
            </Stack>
          </CardContent>
        </Card>

        <DeleteCalculationButton
          calculationId={calculation.id}
          projectName={calculation.project_name}
          returnTo={
            calculation.project_id
              ? `/projetos/${calculation.project_id}`
              : "/?ver=precos"
          }
        />
      </Stack>
    </Container>
  );
}

function AttributeRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <Box className="result-row">
      <Typography component="span">{label}</Typography>
      <Typography component="span" className="result-row-value">
        {value}
      </Typography>
    </Box>
  );
}

function DetailRow({
  label,
  value,
  emphasized = false,
}: {
  label: string;
  value: number;
  emphasized?: boolean;
}) {
  return (
    <Stack className="result-row" direction="row">
      <Typography>{label}</Typography>
      <Typography
        className="result-row-value"
        sx={{ fontWeight: emphasized ? 700 : undefined }}
      >
        {formatMoney(value)}
      </Typography>
    </Stack>
  );
}
