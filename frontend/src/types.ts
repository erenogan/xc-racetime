// Types of the API contract (CLAUDE.md, section 5; report Tables 4.4–4.6).
// Field definitions (labels, ranges, options) are NOT hard-coded: they come from GET /api/meta.

export type FieldType = "int" | "float" | "enum";

export interface FieldOptionObject {
  value: string | number;
  label: string;
}
/** /api/meta may send options as plain strings or as { value, label } objects. */
export type FieldOption = string | FieldOptionObject;

export interface FieldMeta {
  name: string;
  label: string;
  unit?: string;
  type: FieldType;
  min?: number;
  max?: number;
  step?: number;
  options?: FieldOption[];
  required: boolean;
}

export interface MetaResponse {
  fields: FieldMeta[];
}

export interface HealthResponse {
  status: string;
  model_version: string;
}

/** Body of POST /api/predict: one entry per field of /api/meta. wave is null when unknown. */
export type PredictRequest = Record<string, number | string | null>;

export type Scenario = "A_with_wave" | "B_without_wave";

export interface PredictionInterval {
  lower: number;
  upper: number;
  coverage: number;
}

/** One SHAP contribution. Positive = slower (adds minutes), negative = faster. */
export interface Contribution {
  feature: string; // may be a derived feature such as "bmi"
  label: string;
  value: number | string;
  contribution_min: number;
}

export interface PredictResponse {
  prediction_min: number;
  interval: PredictionInterval;
  scenario: Scenario;
  explanation: Contribution[];
  baseline_min: number;
  warnings: string[];
  model_version: string;
}

/** One item of FastAPI's 422 body: { detail: ValidationErrorItem[] }. */
export interface ValidationErrorItem {
  loc: (string | number)[];
  msg: string;
  type: string;
}
