// Builds the validation rules from /api/meta with zod, so that the browser accepts exactly
// the values that the service accepts (FR-3, FR-5). Written to work with zod 3 and zod 4.

import { z } from "zod";
import type { FieldMeta, PredictRequest } from "./types";
import { WAVE_FIELD, formatBound, normalizeOptions } from "./fields";

export type FormValues = Record<string, string>;
export type FieldErrors = Record<string, string>;

/** Accepts "1,73" as well as "1.73". */
export function parseNumber(raw: string): number {
  const s = raw.trim().replace(",", ".");
  if (s === "" || !/^[-+]?\d*\.?\d+$/.test(s)) return Number.NaN;
  return Number(s);
}

function fieldSchema(field: FieldMeta) {
  const options = normalizeOptions(field);
  return z.string().superRefine((raw, ctx) => {
    const value = raw.trim();
    if (value === "") {
      ctx.addIssue({ code: "custom", message: "This field is required." });
      return;
    }
    if (options.length > 0) {
      if (!options.some((o) => o.value === value)) ctx.addIssue({ code: "custom", message: "Choose one of the options." });
      return;
    }
    const n = parseNumber(value);
    if (Number.isNaN(n)) {
      ctx.addIssue({ code: "custom", message: "Enter a number." });
      return;
    }
    if (field.type === "int" && !Number.isInteger(n)) {
      ctx.addIssue({ code: "custom", message: "Enter a whole number." });
      return;
    }
    if ((field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max)) {
      const lo = field.min !== undefined ? formatBound(field.min) : "";
      const hi = field.max !== undefined ? formatBound(field.max) : "";
      ctx.addIssue({ code: "custom", message: `Enter a value between ${lo} and ${hi}.` });
    }
  });
}

export function buildSchema(fields: FieldMeta[], waveOn: boolean) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    if (f.name === WAVE_FIELD) {
      if (waveOn) shape[f.name] = fieldSchema({ ...f, required: true });
      continue;
    }
    shape[f.name] = fieldSchema(f);
  }
  return z.object(shape).superRefine((v, ctx) => {
    const values = v as FormValues;
    const a = parseNumber(values.bmt_races_5y ?? "");
    const b = parseNumber(values.bmt_races_10y ?? "");
    // Same rule and same field as the service: the error is reported on bmt_races_10y.
    if (!Number.isNaN(a) && !Number.isNaN(b) && a > b) {
      ctx.addIssue({ code: "custom", path: ["bmt_races_10y"], message: "Must be at least the number of BMT races in the last 5 years." });
    }
  });
}

/** Validates the form; on success returns the request body for POST /api/predict. */
export function validateForm(
  fields: FieldMeta[],
  values: FormValues,
  waveOn: boolean,
): { ok: true; request: PredictRequest } | { ok: false; errors: FieldErrors } {
  const input: FormValues = {};
  for (const f of fields) input[f.name] = values[f.name] ?? "";
  const result = buildSchema(fields, waveOn).safeParse(input);
  if (!result.success) {
    const errors: FieldErrors = {};
    for (const issue of result.error.issues) {
      const key = String(issue.path[0] ?? "_form");
      if (!errors[key]) errors[key] = issue.message;
    }
    return { ok: false, errors };
  }
  const request: PredictRequest = {};
  for (const f of fields) {
    const raw = (values[f.name] ?? "").trim();
    if (f.name === WAVE_FIELD) {
      request[f.name] = waveOn ? parseNumber(raw) : null;
    } else if (f.type === "enum") {
      request[f.name] = raw;
    } else {
      request[f.name] = parseNumber(raw);
    }
  }
  if (!(WAVE_FIELD in request)) request[WAVE_FIELD] = null;
  return { ok: true, request };
}

/** Non-blocking hints for combinations that are unusual but possible (FR-6). */
export function softWarnings(values: FormValues, waveOn: boolean): string[] {
  const n = (k: string) => parseNumber(values[k] ?? "");
  const out: string[] = [];
  if (n("racing_years_10y") > n("racing_years_total") + 1) {
    out.push("You entered more racing seasons in the last 11 seasons than total years of racing.");
  }
  if (n("races_completed_season") > n("races_planned_season")) {
    out.push("You completed more races this season than you planned.");
  }
  if (waveOn && values.wave === "1" && values.gender === "female") out.push("Wave 1 is the elite men's wave.");
  if (waveOn && values.wave === "2" && values.gender === "male") out.push("Wave 2 is the elite women's wave.");
  return out;
}

