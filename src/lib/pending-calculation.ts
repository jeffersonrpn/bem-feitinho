import type { PriceSource } from "@/domain/calculators/types";

/** A price being saved, kept here while the person signs in. */
export const PENDING_CALCULATION_KEY = "bem-feitinho:pending-calculation";

export type PriceToSave = {
  calculatorId: string;
  values: Record<string, unknown>;
  /** In reais. */
  adjustedTotal: number;
  priceSource: PriceSource;
  projectName: string;
  projectId?: string;
};
