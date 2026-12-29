export type Money = number;

export type CalculatorFieldOption<T extends string = string> = {
  id: T;
  label: string;
  multiplier?: number;
  value?: number;
};

export type Fee =
  | {
    type: "fixed";
    value: number;
  }
  | {
    type: "percentage";
    value: number;
  };

export type CalculatorFieldType =
  | "number"
  | "currency"
  | "select"
  | "percentage"
  | "fee-list";

export type CalculatorFieldMultiplier =
  | {
      type: "linear";
      base: number;
      step: number;
      referenceValue: number;
    }
  | {
      type: "margin";
      percentageBase: number;
    };

export type CalculatorField = {
  id: string;
  label: string;
  /** Name in the options that a person can add to a price. */
  shortLabel?: string;
  type: CalculatorFieldType;
  required?: boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: CalculatorFieldOption[];
  multiplier?: CalculatorFieldMultiplier;
  /** Multiplier for converting the stored numeric value to the unit shown in the form. */
  displayMultiplier?: number;
  calculationHint?: string;
};

export type PricingInput = Record<string, unknown>;

export type ContextSimilarityField = {
  id: string;
  type: "number" | "category";
  weight: number;
  /** Numeric proxy for categorical options, usually their configured effort multiplier. */
  categoryScores?: Record<string, number>;
  /** Kept for compatibility with existing context configurations. */
  minimumScale?: number;
};

export type ContextScoringConfig = {
  calculatorVersion: number;
  currency: string;
  fields: ContextSimilarityField[];
  /** Legacy setting; missing fields now contribute the normalized cohort mean. */
  minimumCoverage?: number;
  maximumDistance: number;
  maximumPeers: number;
  minimumPeers: number;
  calibrationFactor: number;
  /** Distance offset used to keep exact matches finite in inverse-distance weighting. */
  distanceSmoothing?: number;
};

export type HistoricalCalculation = {
  inputSnapshot: PricingInput;
  /** Price accepted by the user, or the calculator suggestion when left blank. */
  observedPrice?: Money;
  /** Labor unit value used when the saved price came from the calculator. */
  referenceLaborUnit?: Money;
  priceSource?: PriceSource;
  /** Legacy in-memory shape used by older saved fixtures. */
  suggestedTotal?: Money;
  currency: string;
  calculatorVersion: number;
};

export type PriceSource = "manual" | "calculator";

export type ContextScore =
  | {
      status: "available";
      score: number;
      meanPrice: Money;
      standardDeviation: number;
      peerCount: number;
      basePrice: Money;
      suggestedPrice: Money;
    }
  | {
      status: "unavailable";
      reason:
        | "no-comparable-attributes"
        | "no-neighbors"
        | "insufficient-peers"
        | "zero-variance"
        | "history-unavailable";
      peerCount: number;
      basePrice: Money;
    };

export type PricingAdjustment = {
  id: string;
  label: string;
  multiplier: number;
  amount: Money;
};

export type PricingFee = {
  label: string;
  type: "fixed" | "percentage";
  rate?: number;
  amount: number;
};

export type PricingBreakdown = {
  baseLabor: Money;
  labor: Money;
  complexityScore: number;
  effortMultiplier: number;
  /** Legacy field kept for previously saved snapshots. */
  referenceHourlyRate: Money;
  referenceLaborUnit?: Money;
  referenceLaborUnitKind?: "hour" | "base";
  referenceRateSource?: "history" | "starter";
  referenceRateSamples?: number;
  materials: Money;
  indirectCosts: Money;
  fees: {
    total: number;
    items: PricingFee[];
  };
  profit: Money;
  adjustments: PricingAdjustment[];
};

export type PricingResult = {
  total: Money;
  subtotal: Money;
  suggestedTotal: Money;
  /** A multiplier applied to the whole price after costs, fees, and margin. */
  timeMultiplier?: number;
  breakdown: PricingBreakdown;
  contextScore?: ContextScore;
};

export type PricingConfig<TInput extends PricingInput = PricingInput> = {
  calculate: (input: TInput) => PricingResult;
};

/** Which fields receive the time timed for a project or by the assistant. */
export type WorkTimeConfig =
  | { type: "total"; hoursField: string }
  | {
      type: "sessions";
      sessionsField: string;
      hoursPerSessionField: string;
    };

export type CalculatorConfig = {
  id: string;
  name: string;
  description: string;
  fields: CalculatorField[];
  contextScoring: ContextScoringConfig;
  workTime?: WorkTimeConfig;
};
