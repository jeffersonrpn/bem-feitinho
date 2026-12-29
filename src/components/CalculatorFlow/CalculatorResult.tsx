"use client";

import Link from "next/link";

import {
  Box,
  Button,
  Card,
  CardContent,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  Alert,
} from "@mui/material";

import { useState } from "react";

import type {
  PricingResult,
} from "@/domain/calculators/types";

import type { LinkedProject } from "./WorkTimePicker";

function formatMoney(
  cents: number,
) {
  return new Intl.NumberFormat(
    "pt-BR",
    {
      style: "currency",
      currency: "BRL",
    },
  ).format(cents / 100);
}

type CalculatorResultProps = {
  result: PricingResult;
  project?: LinkedProject;
  adjustedTotal?: number | null;
  onAdjustedTotalChange?: (value?: number) => void;
  onSave: (projectName: string) => Promise<boolean>;
  saveStatus?: "saving" | "saved";
  saveError?: string;
};

export function CalculatorResult({
  result,
  project,
  adjustedTotal,
  onAdjustedTotalChange,
  onSave,
  saveStatus,
  saveError,
}: CalculatorResultProps) {
  const [localEditedTotal, setLocalEditedTotal] = useState(
    String(result.total / 100),
  );
  const [projectName, setProjectName] = useState(project?.name ?? "");
  const [projectNameError, setProjectNameError] = useState<string>();
  const [isProjectDialogOpen, setIsProjectDialogOpen] = useState(false);
  const {
    breakdown,
  } = result;

  const editedTotal = adjustedTotal === null
    ? undefined
    : adjustedTotal ?? Number(localEditedTotal);
  const displayedTotal = typeof editedTotal === "number" && Number.isFinite(editedTotal)
    ? Math.round(editedTotal * 100)
    : result.total;
  const inputValue = adjustedTotal === null
    ? ""
    : adjustedTotal ?? localEditedTotal;

  async function handleProjectSave() {
    const normalizedProjectName = projectName.trim();

    if (!normalizedProjectName) {
      setProjectNameError("Informe um nome para o projeto.");
      return;
    }

    const saved = await onSave(normalizedProjectName);

    if (saved) {
      setIsProjectDialogOpen(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography
          variant="body1"
          color="text.secondary"
        >
          Seu preço sugerido
        </Typography>

        <Typography
          variant="h1"
          color="primary.dark"
          sx={{
            fontSize: {
              xs: "2.75rem",
              sm: "3.5rem",
            },
            mt: 1,
          }}
        >
          {formatMoney(displayedTotal)}
        </Typography>

        {result.contextScore?.status === "available" && (
          <Stack spacing={0.25} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Índice do projeto {new Intl.NumberFormat("pt-BR", {
                signDisplay: "always",
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              }).format(result.contextScore.score)} · {result.contextScore.score > 0
                ? "acima"
                : result.contextScore.score < 0
                  ? "abaixo"
                  : "na média"} do conjunto histórico
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Preço-base: {formatMoney(result.contextScore.basePrice)} · referência: {formatMoney(result.contextScore.meanPrice)} em {result.contextScore.peerCount} projetos
            </Typography>
          </Stack>
        )}

        {result.contextScore?.status === "unavailable" && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: "block" }}>
            {result.contextScore.reason === "history-unavailable"
              ? "Não foi possível consultar o histórico; o preço-base foi mantido."
              : "Histórico insuficiente para calcular o score; o preço-base foi mantido."}
          </Typography>
        )}

        <TextField
          className="touch-field"
          label="Ajustar preço sugerido"
          type="number"
          value={inputValue}
          onChange={(event) => {
            const rawValue = event.target.value;
            const value = rawValue.trim() === ""
              ? undefined
              : Number(rawValue);
            setLocalEditedTotal(rawValue);
            onAdjustedTotalChange?.(
              value !== undefined && Number.isFinite(value)
                ? value
                : undefined,
            );
          }}
          slotProps={{
            htmlInput: { min: 0, step: 0.01 },
          }}
          helperText="Se deixar em branco, será usado o preço calculado."
          fullWidth
          sx={{ mt: 2 }}
        />

        <Button
          fullWidth
          variant="contained"
          onClick={() => setIsProjectDialogOpen(true)}
          disabled={saveStatus === "saving" || saveStatus === "saved"}
          sx={{ mt: 2 }}
        >
          {saveStatus === "saving"
            ? "Salvando..."
            : saveStatus === "saved"
              ? "Cálculo salvo"
              : "Salvar este cálculo"}
        </Button>

        {saveStatus === "saved" && (
          <Button
            component={Link}
            href={project ? `/projetos/${project.id}` : "/?ver=precos"}
            fullWidth
            sx={{ mt: 1 }}
          >
            {project ? "Ver projeto" : "Ver preços guardados"}
          </Button>
        )}

        {saveError && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {saveError}
          </Alert>
        )}

        <Dialog
          open={isProjectDialogOpen}
          onClose={() => setIsProjectDialogOpen(false)}
          fullWidth
          maxWidth="xs"
        >
          <Box
            component="form"
            onSubmit={(event) => {
              event.preventDefault();
              void handleProjectSave();
            }}
          >
            <DialogTitle>Nome do projeto</DialogTitle>
            <DialogContent>
              <TextField
                autoFocus
                fullWidth
                label="Nome do projeto"
                value={projectName}
                onChange={(event) => {
                  setProjectName(event.target.value);
                  setProjectNameError(undefined);
                }}
                error={Boolean(projectNameError)}
                helperText={projectNameError ?? "Ex.: Tatuagem floral da Ana"}
                slotProps={{ htmlInput: { maxLength: 120 } }}
              />
            </DialogContent>
            <DialogActions className="project-dialog-actions">
              <Button
                type="button"
                onClick={() => setIsProjectDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={saveStatus === "saving"}
              >
                Salvar cálculo
              </Button>
            </DialogActions>
          </Box>
        </Dialog>
      </Box>

      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h5">
              Como chegamos aqui?
            </Typography>

            <ResultRow
              label="Mão de obra base"
              value={breakdown.baseLabor}
            />

            {breakdown.referenceRateSource && (
              <Typography variant="caption" color="text.secondary">
                {breakdown.referenceLaborUnitKind === "base"
                  ? "Valor base de referência: "
                  : "Taxa de referência: "}
                {formatMoney(breakdown.referenceLaborUnit ?? breakdown.referenceHourlyRate)}
                {breakdown.referenceLaborUnitKind === "hour" ? "/h" : ""}
                {breakdown.referenceRateSource === "history"
                  ? ` · baseada em ${breakdown.referenceRateSamples} preço(s) do seu histórico`
                  : " · referência inicial, sem amostra histórica válida"}
              </Typography>
            )}

            {typeof result.timeMultiplier === "number" && (
              <Typography variant="body2" color="text.secondary">
                Fator de tempo aplicado ao preço inteiro: {result.timeMultiplier.toFixed(1)}×
              </Typography>
            )}

            <Typography variant="body2" color="text.secondary">
              Complexidade: {breakdown.complexityScore}/10 · esforço: {breakdown.effortMultiplier.toFixed(1)}x
            </Typography>

            {breakdown.adjustments.length >
              0 && (
              <>
                <Divider />

                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                >
                  Ajustes
                </Typography>

                {breakdown.adjustments.map(
                  (adjustment) => (
                    <ResultRow
                      key={adjustment.id}
                      label={
                        adjustment.label
                      }
                      value={
                        adjustment.amount
                      }
                      prefix="+ "
                    />
                  ),
                )}
              </>
            )}

            <Divider />

            <ResultRow
              label="Mão de obra ajustada"
              value={breakdown.labor}
              emphasized
            />

            <ResultRow
              label="Materiais"
              value={
                breakdown.materials
              }
            />

            <ResultRow
              label="Custos indiretos"
              value={
                breakdown.indirectCosts
              }
            />

            <ResultRow
              label="Taxas"
              value={breakdown.fees.total}
            />

            <Divider />

            <ResultRow
              label="Custo antes do lucro"
              value={result.subtotal}
              emphasized
            />

            <ResultRow
              label="Lucro estimado"
              value={breakdown.profit}
            />

            <Divider />

            <ResultRow
              label="Preço sugerido"
              value={displayedTotal}
              emphasized
            />
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}

type ResultRowProps = {
  label: string;
  value: number;
  prefix?: string;
  emphasized?: boolean;
};

function ResultRow({
  label,
  value,
  prefix = "",
  emphasized = false,
}: ResultRowProps) {
  return (
    <Box className={`result-row${emphasized ? " result-row-emphasized" : ""}`}>
      <Typography
        component="span"
        variant={emphasized ? "body1" : "body2"}
      >
        {label}
      </Typography>

      <Typography
        component="span"
        variant={emphasized ? "body1" : "body2"}
        className="result-row-value"
      >
        {prefix}
        {formatMoney(value)}
      </Typography>
    </Box>
  );
}
