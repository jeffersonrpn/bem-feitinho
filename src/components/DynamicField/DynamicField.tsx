"use client";

import { Grid, MenuItem, TextField } from "@mui/material";

import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";

import type { CalculatorField } from "@/domain/calculators/types";
import type { Fee } from "@/app/domain/calculators/types";
import { FeeField } from "./FeeField";

type DynamicFieldProps<T extends FieldValues> = {
  field: CalculatorField;
  control: Control<T>;
  influenceText?: string;
};

export function DynamicField<T extends FieldValues>({
  field,
  control,
  influenceText,
}: DynamicFieldProps<T>) {
  return (
    <Grid container spacing={1}>
      <Grid size={12}>
        <Controller
          name={field.id as Path<T>}
          control={control}
          render={({ field: controllerField, fieldState }) => {
            const helperText = fieldState.error?.message ?? (
              influenceText
                ? `Fator no preço: ${influenceText}×`
                : field.calculationHint
            );

            if (field.type === "fee-list") {
              return (
                <FeeField
                  label={field.label}
                  value={(controllerField.value as Fee[] | undefined) ?? []}
                  onChange={controllerField.onChange}
                  onBlur={controllerField.onBlur}
                  error={fieldState.error?.message}
                />
              );
            }

            if (field.type === "select") {
              return (
                <TextField
                  select
                  fullWidth
                  size="small"
                  label={field.label}
                  value={controllerField.value ?? ""}
                  onChange={controllerField.onChange}
                  onBlur={controllerField.onBlur}
                  error={!!fieldState.error}
                  helperText={helperText}
                  required={field.required}
                >
                  {field.options?.map((option) => (
                    <MenuItem key={option.id} value={option.id}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
              );
            }

            const isCurrency = field.type === "currency";
            const isPercentage = field.type === "percentage";
            const displayMultiplier = field.displayMultiplier ?? 1;
            const inputValue = typeof controllerField.value === "number"
              // Hides floating-point noise, such as 31 minutes shown as 31.000000000000004.
              ? Number((controllerField.value * displayMultiplier).toPrecision(12))
              : controllerField.value ?? "";

            return (
              <TextField
                fullWidth
                label={field.label}
                type="number"
                size="small"
                value={inputValue}
                onChange={(event) => {
                  const value = event.target.value;

                  controllerField.onChange(
                    value === ""
                      ? undefined
                      : Number(value) / displayMultiplier,
                  );
                }}
                onBlur={controllerField.onBlur}
                error={!!fieldState.error}
                helperText={helperText}
                required={field.required}
                slotProps={{
                  inputLabel: {
                    shrink: true,
                  },
                  htmlInput: {
                    min: field.min === undefined
                      ? undefined
                      : field.min * displayMultiplier,
                    max: field.max === undefined
                      ? undefined
                      : field.max * displayMultiplier,
                    step: field.step === undefined
                      ? undefined
                      : field.step * displayMultiplier,
                    inputMode: "decimal",
                  },
                  input: {
                    ...(isCurrency
                      ? {
                          startAdornment: (
                            <span
                              style={{
                                marginRight: 8,
                              }}
                            >
                              R$
                            </span>
                          ),
                        }
                      : {}),
                    ...(isPercentage
                      ? {
                          endAdornment: (
                            <span
                              style={{
                                marginLeft: 8,
                              }}
                            >
                              %
                            </span>
                          ),
                        }
                      : {}),
                  },
                }}
              />
            );
          }}
        />
      </Grid>
    </Grid>
  );
}

