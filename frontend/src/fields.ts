// How the fields of /api/meta are arranged on the page. Only the layout is defined here;
// labels, units, ranges and options always come from /api/meta.

import type { FieldMeta, FieldOption } from "./types";

export interface FieldGroup {
  id: string;
  title: string;
  subtitle: string;
  names: string[];
}

export const GROUPS: FieldGroup[] = [
  { id: "about", title: "About you", subtitle: "Body measurements on race day", names: ["age", "gender", "height_m", "weight_kg"] },
  { id: "experience", title: "Racing experience", subtitle: "Your history with ski racing and the BMT", names: ["bmt_races_5y", "bmt_races_10y", "racing_years_10y", "racing_years_total"] },
  { id: "training", title: "Training", subtitle: "Typical week over the last 6 weeks", names: ["weekly_hours_xc", "weekly_hours_strength", "weekly_hours_other", "training_level"] },
  { id: "season", title: "This season", subtitle: "Races before and including the BMT", names: ["races_completed_season", "races_planned_season"] },
];

export const WAVE_FIELD = "wave";

/** Descriptions of the starting waves (race organisation, Table 2.1 of the dataset description). */
export const WAVE_DESCRIPTIONS: Record<number, string> = {
  1: "Elite men",
  2: "Elite women",
  3: "Fastest qualifiers",
  4: "Next fastest qualifiers",
  5: "Open entry",
  6: "Open entry",
  7: "Open entry",
};

/** Groups with the fields that /api/meta actually returned; unknown fields go to the last group. */
export function arrangeFields(fields: FieldMeta[]): { group: FieldGroup; fields: FieldMeta[] }[] {
  const byName = new Map(fields.map((f) => [f.name, f]));
  const used = new Set<string>([WAVE_FIELD]);
  const result = GROUPS.map((group) => {
    const list = group.names.map((n) => byName.get(n)).filter((f): f is FieldMeta => f !== undefined);
    list.forEach((f) => used.add(f.name));
    return { group, fields: list };
  });
  const rest = fields.filter((f) => !used.has(f.name));
  if (rest.length) result[result.length - 1].fields.push(...rest);
  return result.filter((g) => g.fields.length > 0);
}

export interface NormalizedOption {
  value: string; // form values are strings; converted to the field type on submit
  label: string;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * /api/meta options may be plain strings or { value, label } objects.
 * For an int field with string options (training_level), the user picks a label and the
 * API receives the integer min, min+1, ... in the order of the options.
 */
export function normalizeOptions(field: FieldMeta): NormalizedOption[] {
  const options: FieldOption[] = field.options ?? [];
  return options.map((opt, i) => {
    if (typeof opt === "object") return { value: String(opt.value), label: opt.label };
    if (field.type === "enum") return { value: opt, label: capitalize(opt) };
    const value = (field.min ?? 1) + i;
    return { value: String(value), label: opt };
  });
}

export function formatBound(x: number): string {
  return Number.isInteger(x) ? String(x) : String(Math.round(x * 100) / 100);
}

/** Hint shown under a numeric input, for example "12–86 years". */
export function rangeHint(field: FieldMeta): string {
  if (field.min === undefined || field.max === undefined) return field.unit ?? "";
  const range = `${formatBound(field.min)}–${formatBound(field.max)}`;
  const kind = field.type === "int" ? "whole number, " : "";
  return `${kind}${range}${field.unit ? ` ${field.unit}` : ""}`;
}
