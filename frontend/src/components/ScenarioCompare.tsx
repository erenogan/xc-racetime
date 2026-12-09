import { useEffect, useRef, useState } from "react";
import type { FieldMeta, PredictRequest, PredictResponse } from "../types";
import { predict } from "../api";
import { WAVE_DESCRIPTIONS, WAVE_FIELD } from "../fields";
import { formatDuration } from "../format";
import { SplitIcon, Spinner } from "./Icons";

type Other = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "done"; result: PredictResponse };

interface ScenarioCompareProps {
  baseRequest: PredictRequest;
  mainResult: PredictResponse;
  waveField?: FieldMeta;
}

interface Row {
  label: string;
  sub: string;
  result: PredictResponse;
  tone: "wave" | "nowave";
}

/** Shows the prediction with and without the starting wave on one shared scale (report, Scenario A vs B). */
export default function ScenarioCompare({ baseRequest, mainResult, waveField }: ScenarioCompareProps) {
  const mainHasWave = mainResult.scenario === "A_with_wave";
  const mainWave = mainHasWave ? Number(baseRequest[WAVE_FIELD]) : null;
  const [other, setOther] = useState<Other>({ status: "idle" });
  const [pickedWave, setPickedWave] = useState<number | null>(null);
  const reqId = useRef(0);

  async function run(request: PredictRequest) {
    const id = ++reqId.current;
    setOther({ status: "loading" });
    try {
      const result = await predict(request);
      if (id === reqId.current) setOther({ status: "done", result });
    } catch {
      if (id === reqId.current) setOther({ status: "error" });
    }
  }

  // With a wave: compare automatically with the same skier without a wave.
  useEffect(() => {
    setPickedWave(null);
    if (mainHasWave) void run({ ...baseRequest, [WAVE_FIELD]: null });
    else setOther({ status: "idle" });
  }, [baseRequest, mainHasWave]);

  function pick(w: number) {
    setPickedWave(w);
    void run({ ...baseRequest, [WAVE_FIELD]: w });
  }

  const min = waveField?.min ?? 1;
  const max = waveField?.max ?? 7;
  const waves = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  const rows: Row[] = [];
  const mainRow: Row = mainHasWave
    ? { label: `With wave ${mainWave}`, sub: WAVE_DESCRIPTIONS[mainWave ?? 0] ?? "", result: mainResult, tone: "wave" }
    : { label: "Without wave", sub: "Your prediction", result: mainResult, tone: "nowave" };
  if (other.status === "done") {
    const otherRow: Row = mainHasWave
      ? { label: "Without wave", sub: "Same skier, wave unknown", result: other.result, tone: "nowave" }
      : { label: `With wave ${pickedWave}`, sub: WAVE_DESCRIPTIONS[pickedWave ?? 0] ?? "", result: other.result, tone: "wave" };
    rows.push(...(mainHasWave ? [mainRow, otherRow] : [otherRow, mainRow]));
  } else {
    rows.push(mainRow);
  }

  const lo = Math.min(...rows.map((r) => Math.min(r.result.interval.lower, r.result.baseline_min)));
  const hi = Math.max(...rows.map((r) => Math.max(r.result.interval.upper, r.result.baseline_min)));
  const pad = Math.max((hi - lo) * 0.08, 3);
  const dMin = lo - pad;
  const dMax = hi + pad;
  const pct = (x: number) => `${((x - dMin) / (dMax - dMin)) * 100}%`;

  const withRow = rows.find((r) => r.tone === "wave");
  const withoutRow = rows.find((r) => r.tone === "nowave");
  const width = (r: Row) => Math.round(r.result.interval.upper - r.result.interval.lower);

  return (
    <section className="card rise flex flex-col p-5 sm:p-7" aria-labelledby="compare-title">
      <div className="flex items-start gap-3.5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-blue-900/10">
          <SplitIcon className="h-5 w-5" />
        </span>
        <div>
          <h3 id="compare-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
            With or without a starting wave
          </h3>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">The same skier, predicted by the two models of the project.</p>
        </div>
      </div>

      {!mainHasWave && (
        <div className="mt-5">
          <p className="mb-2 text-sm font-medium text-slate-800 dark:text-slate-100">What if you had a starting wave?</p>
          <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Choose a wave to compare">
            {waves.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => pick(w)}
                aria-pressed={pickedWave === w}
                title={WAVE_DESCRIPTIONS[w]}
                className={`h-10 rounded-xl text-sm font-semibold tabular-nums ring-1 transition duration-200 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${
                  pickedWave === w
                    ? "bg-blue-700 text-white ring-blue-700 shadow-md shadow-blue-700/25"
                    : "bg-white text-slate-700 ring-slate-300 hover:ring-slate-400 dark:bg-slate-900 dark:text-slate-200 dark:ring-white/15 dark:hover:ring-slate-500"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 space-y-5">
        {rows.map((r) => (
          <div key={r.label} className="fade">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                {r.label} <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">{r.sub}</span>
              </p>
              <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50">{formatDuration(r.result.prediction_min)}</p>
            </div>
            <div className="relative mt-2 h-6" aria-hidden="true">
              <div className="absolute inset-x-0 top-2.5 h-1 rounded-full bg-slate-100 dark:bg-slate-800" />
              <div
                className={`absolute top-1.5 h-3 rounded-full transition-all duration-700 ease-out-soft ${
                  r.tone === "wave" ? "bg-gradient-to-r from-sky-400 to-blue-600" : "bg-gradient-to-r from-slate-300 to-slate-400 dark:from-slate-500 dark:to-slate-400"
                }`}
                style={{ left: pct(r.result.interval.lower), width: `calc(${pct(r.result.interval.upper)} - ${pct(r.result.interval.lower)})` }}
              />
              <div
                className="absolute top-0 h-6 w-1.5 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-white transition-all duration-700 ease-out-soft dark:bg-white dark:ring-slate-900"
                style={{ left: pct(r.result.prediction_min) }}
              />
            </div>
            <p className="mt-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {Math.round(r.result.interval.lower)}–{Math.round(r.result.interval.upper)} min · range {width(r)} min
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 min-h-12 rounded-xl bg-slate-50 p-3.5 text-[13px] leading-relaxed text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
        {other.status === "loading" && (
          <span className="flex items-center gap-2">
            <Spinner className="h-4 w-4 text-blue-600" /> Asking the model…
          </span>
        )}
        {other.status === "error" && <span className="text-rose-600 dark:text-rose-400">The comparison could not be loaded. Please try again.</span>}
        {other.status === "idle" && <span>Choose a wave above to see how much a known wave narrows the likely range.</span>}
        {other.status === "done" && withRow && withoutRow && (
          <span>
            Knowing the wave changes the likely range from{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">{width(withoutRow)} min</strong> to{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">{width(withRow)} min</strong>, and the prediction by{" "}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {Math.abs(Math.round(withRow.result.prediction_min - withoutRow.result.prediction_min))} min
            </strong>
            .
          </span>
        )}
      </div>
    </section>
  );
}
