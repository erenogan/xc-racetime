// Fake backend for UI development (VITE_USE_MOCK=true). It follows the real API's shapes and quirks:
// meta from the service, 422 errors in FastAPI format, the BMT rule reported on bmt_races_10y,
// 15–16 contributions including a "bmi" row, a variable interval width and occasional warnings.
// Mock numbers are NOT model results: never use them in the report or the presentation.

import { ApiError, parseValidationErrors } from "./errors";
import type { Contribution, HealthResponse, MetaResponse, PredictRequest, PredictResponse, ValidationErrorItem } from "./types";

const DELAY_MS = 650;
const BASELINE = 104; // like baseline_min: the model's average prediction, not a real average time
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const r1 = (x: number) => Math.round(x * 10) / 10;

const META: MetaResponse = {
  fields: [
    { name: "age", label: "Age", unit: "years", type: "int", min: 12, max: 86, required: true },
    { name: "height_m", label: "Height", unit: "m", type: "float", min: 1.4, max: 2.06, step: 0.01, required: true },
    { name: "weight_kg", label: "Weight", unit: "kg", type: "float", min: 34.09, max: 115.91, step: 0.1, required: true },
    { name: "gender", label: "Gender", type: "enum", options: ["female", "male"], required: true },
    { name: "bmt_races_5y", label: "BMT races completed in the last 5 years", type: "int", min: 0, max: 5, required: true },
    { name: "bmt_races_10y", label: "BMT races completed in the last 10 years", type: "int", min: 0, max: 10, required: true },
    { name: "racing_years_10y", label: "Ski-racing seasons in the last 11 seasons (including this one)", type: "int", min: 1, max: 11, required: true },
    { name: "racing_years_total", label: "Total years of ski racing", unit: "years", type: "int", min: 0, max: 46, required: true },
    { name: "weekly_hours_xc", label: "Weekly cross-country ski training", unit: "h/week", type: "float", min: 0, max: 17, required: true },
    { name: "weekly_hours_strength", label: "Weekly strength & power training", unit: "h/week", type: "float", min: 0, max: 15, required: true },
    { name: "weekly_hours_other", label: "Weekly other training", unit: "h/week", type: "float", min: 0, max: 30, required: true },
    {
      name: "training_level", label: "Overall training level", type: "int", min: 1, max: 5, required: true,
      options: ["Very low (about 6 h/week)", "Low (about 9 h/week)", "Moderate (about 11 h/week)", "High (about 13 h/week)", "Very high (about 19 h/week)"],
    },
    { name: "races_completed_season", label: "Races completed this season", type: "int", min: 0, max: 20, required: true },
    { name: "races_planned_season", label: "Races planned this season", type: "int", min: 0, max: 40, required: true },
    { name: "wave", label: "Starting wave", type: "int", min: 1, max: 7, required: false },
  ],
};

export async function mockHealth(): Promise<HealthResponse> {
  await sleep(150);
  return { status: "ok", model_version: "mock" };
}

export async function mockMeta(): Promise<MetaResponse> {
  await sleep(250);
  return structuredClone(META);
}

function validate(input: PredictRequest): ValidationErrorItem[] {
  const errors: ValidationErrorItem[] = [];
  for (const f of META.fields) {
    const v = input[f.name];
    const loc = ["body", f.name];
    if (v === null || v === undefined) {
      if (f.required) errors.push({ loc, msg: "Field required", type: "missing" });
      continue;
    }
    if (f.type === "enum") continue;
    if (typeof v !== "number" || Number.isNaN(v)) errors.push({ loc, msg: "Input should be a valid number", type: "float_parsing" });
    else if (f.min !== undefined && v < f.min) errors.push({ loc, msg: `Input should be greater than or equal to ${f.min}`, type: "greater_than_equal" });
    else if (f.max !== undefined && v > f.max) errors.push({ loc, msg: `Input should be less than or equal to ${f.max}`, type: "less_than_equal" });
  }
  if (Number(input.bmt_races_5y) > Number(input.bmt_races_10y)) {
    errors.push({ loc: ["body", "bmt_races_10y"], msg: "Value error, must be at least the number of BMT races in the last 5 years", type: "value_error" });
  }
  return errors;
}

const LABELS: Record<string, string> = {
  age: "Age", gender: "Gender", height_m: "Height", weight_kg: "Weight", bmi: "BMI",
  bmt_races_5y: "BMT races (5 y)", bmt_races_10y: "BMT races (10 y)", racing_years_10y: "Racing seasons (11 y)",
  racing_years_total: "Racing years (total)", weekly_hours_xc: "Weekly XC training", weekly_hours_strength: "Strength training",
  weekly_hours_other: "Other training", training_level: "Training level", races_completed_season: "Races completed",
  races_planned_season: "Races planned", wave: "Starting wave",
};

export async function mockPredict(input: PredictRequest): Promise<PredictResponse> {
  await sleep(DELAY_MS);
  const errors = validate(input);
  if (errors.length) throw new ApiError("Some values are invalid. Please check the highlighted fields.", "validation", parseValidationErrors({ detail: errors }));

  const n = (k: string) => Number(input[k]);
  const bmi = n("weight_kg") / (n("height_m") * n("height_m"));
  const raw: Record<string, number> = {
    age: (n("age") - 48) * 0.45,
    gender: input.gender === "male" ? -6 : 6,
    height_m: (1.74 - n("height_m")) * 4,
    weight_kg: (n("weight_kg") - 70) * 0.08,
    bmi: (bmi - 22.9) * 0.7,
    weekly_hours_xc: (5.7 - n("weekly_hours_xc")) * 1.8,
    weekly_hours_strength: (1.8 - n("weekly_hours_strength")) * 0.6,
    weekly_hours_other: (3.4 - n("weekly_hours_other")) * 0.3,
    training_level: (3 - n("training_level")) * 2.5,
    racing_years_total: (12 - n("racing_years_total")) * 0.25,
    racing_years_10y: (7 - n("racing_years_10y")) * 0.4,
    bmt_races_10y: (3 - n("bmt_races_10y")) * 0.5,
    bmt_races_5y: (1.8 - n("bmt_races_5y")) * 0.5,
    races_completed_season: (2.3 - n("races_completed_season")) * 0.6,
    races_planned_season: (5 - n("races_planned_season")) * 0.2,
  };
  const contrib = new Map<string, number>(Object.entries(raw).map(([k, v]) => [k, r1(v)]));
  const withWave = input.wave !== null && input.wave !== undefined;
  if (withWave) {
    const others = [...contrib.values()].reduce((a, b) => a + b, 0);
    contrib.set("wave", r1(110 + (n("wave") - 4) * 10 - BASELINE - others));
  }
  const prediction = r1(BASELINE + [...contrib.values()].reduce((a, b) => a + b, 0));
  // Interval half-width varies between about 8 and 38 minutes, like the real CV+ intervals.
  const half = withWave ? 8 + (n("wave") - 1) * 2.5 : Math.min(38, 18 + Math.abs(n("age") - 45) * 0.35 + Math.max(0, 4 - n("weekly_hours_xc")) * 1.5);

  const explanation: Contribution[] = [...contrib.entries()]
    .map(([feature, c]) => ({
      feature,
      label: LABELS[feature] ?? feature,
      value: feature === "bmi" ? r1(bmi) : (input[feature] as number | string),
      contribution_min: c,
    }))
    .sort((a, b) => Math.abs(b.contribution_min) - Math.abs(a.contribution_min));

  const warnings: string[] = [];
  if (withWave && n("wave") === 1 && input.gender === "female") warnings.push("Wave 1 is the elite men's wave; few training skiers had this combination, so the prediction is less reliable.");
  if (withWave && n("wave") === 2 && input.gender === "male") warnings.push("Wave 2 is the elite women's wave; few training skiers had this combination, so the prediction is less reliable.");
  if (n("racing_years_10y") > n("racing_years_total") + 1) warnings.push("Racing seasons in the last 11 seasons is higher than total years of racing.");

  return {
    prediction_min: prediction,
    interval: { lower: r1(prediction - half), upper: r1(prediction + half * 1.1), coverage: 0.9 },
    scenario: withWave ? "A_with_wave" : "B_without_wave",
    explanation,
    baseline_min: BASELINE,
    warnings,
    model_version: "mock",
  };
}
