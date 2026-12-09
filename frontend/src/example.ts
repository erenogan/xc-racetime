import type { FormValues } from "./schema";

// Example skier close to the dataset medians, used by "Fill example" (FR-13).
// These are input values, not results. To be confirmed with Eren.
export const EXAMPLE_VALUES: FormValues = {
  age: "48",
  gender: "male",
  height_m: "1.73",
  weight_kg: "68",
  bmt_races_5y: "1",
  bmt_races_10y: "1",
  racing_years_10y: "7",
  racing_years_total: "10",
  weekly_hours_xc: "5",
  weekly_hours_strength: "2",
  weekly_hours_other: "2",
  training_level: "3",
  races_completed_season: "1",
  races_planned_season: "4",
};
