import { useEffect, useState } from "react";
import type { Contribution, PredictResponse } from "../types";
import { formatDuration, formatMinutes, formatValue } from "../format";
import IntervalBar from "./IntervalBar";
import ContributionChart from "./ContributionChart";
import Confetti from "./Confetti";
import { AlertIcon, AnchorIcon, BoltIcon, FlagIcon, GaugeIcon, InfoIcon, TimerIcon } from "./Icons";

/** Length of the Boulder Mountain Tour course, as in the report. Pace and speed are the predicted time divided by it. */
const COURSE_KM = 32;

/** Animates a number up to the target (instant when the user prefers reduced motion). */
function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(target);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setValue(target);
      return;
    }
    const from = Math.max(target - 30, 0);
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      setValue(from + (target - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

function pace(minutes: number): string {
  const perKm = minutes / COURSE_KM;
  const m = Math.floor(perKm);
  const s = Math.round((perKm - m) * 60);
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Headline that compares the prediction with baseline_min, the model's average prediction
 * (not the real average race time; it differs between the scenarios with and without the wave).
 */
function motivation(prediction: number, baseline: number): { title: string; text: string } {
  const diff = Math.round(baseline - prediction);
  const ref = "the model's average prediction";
  if (diff >= 10) return { title: "Well below the average", text: `About ${diff} min below ${ref}.` };
  if (diff >= 2) return { title: "Below the average", text: `${diff} min below ${ref}.` };
  if (diff > -2) return { title: "Right on the average", text: `Close to ${ref}.` };
  return { title: "Above the average", text: `${-diff} min above ${ref}.` };
}

function Bib({ wave }: { wave: number | null }) {
  return (
    <div className="float-slow w-[4.6rem] -rotate-3 overflow-hidden rounded-lg bg-white text-center shadow-xl shadow-black/30" aria-hidden="true">
      <div className="bg-rose-600 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] text-white">BMT</div>
      <div className="font-display text-2xl font-bold leading-8 text-slate-900">{wave ?? "—"}</div>
      <div className="pb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-500">{wave ? "Wave" : "No wave"}</div>
    </div>
  );
}

function Highlights({ explanation }: { explanation: Contribution[] }) {
  const helper = explanation.filter((c) => c.contribution_min < 0).sort((a, b) => a.contribution_min - b.contribution_min)[0];
  const drag = explanation.filter((c) => c.contribution_min > 0).sort((a, b) => b.contribution_min - a.contribution_min)[0];
  if (!helper && !drag) return null;
  return (
    <div className="mt-7 grid gap-3 sm:grid-cols-2">
      {helper && (
        <div className="rounded-2xl bg-gradient-to-br from-emerald-50 dark:from-emerald-500/10 to-white dark:to-transparent p-4 ring-1 ring-emerald-100 dark:ring-emerald-400/20">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            <BoltIcon className="h-4 w-4" />
            Lowers the prediction most
          </div>
          <p className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            {helper.label} <span className="text-sm font-medium text-slate-400 dark:text-slate-500">{formatValue(helper.value)}</span>
          </p>
          <p className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">−{Math.abs(helper.contribution_min).toFixed(1)} min</p>
        </div>
      )}
      {drag && (
        <div className="rounded-2xl bg-gradient-to-br from-rose-50 dark:from-rose-500/10 to-white dark:to-transparent p-4 ring-1 ring-rose-100 dark:ring-rose-400/20">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
            <AnchorIcon className="h-4 w-4" />
            Raises the prediction most
          </div>
          <p className="mt-2 font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            {drag.label} <span className="text-sm font-medium text-slate-400 dark:text-slate-500">{formatValue(drag.value)}</span>
          </p>
          <p className="text-sm font-semibold tabular-nums text-rose-700 dark:text-rose-400">+{drag.contribution_min.toFixed(1)} min</p>
        </div>
      )}
    </div>
  );
}

interface ResultCardProps {
  result: PredictResponse;
  stale: boolean;
  wave: number | null;
}

export default function ResultCard({ result, stale, wave }: ResultCardProps) {
  const shown = useCountUp(result.prediction_min);
  const withWave = result.scenario === "A_with_wave";
  const coverage = Math.round(result.interval.coverage * 100);
  const mood = motivation(result.prediction_min, result.baseline_min);
  const speed = (COURSE_KM / result.prediction_min) * 60;
  const burstKey = `${result.prediction_min}-${result.interval.lower}-${result.interval.upper}`;

  return (
    <div aria-live="polite">
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0a1533] via-[#132c66] to-[#1d4ed8] p-6 text-white sm:p-7">
        <svg className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.07]" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="1.2">
            <path d="M-10 250 C 80 210, 160 270, 260 220 S 380 190, 420 210" />
            <path d="M-10 220 C 80 180, 170 240, 270 190 S 380 160, 420 180" />
            <path d="M-10 190 C 90 150, 180 210, 280 160 S 380 130, 420 150" />
          </g>
        </svg>
        {!stale && <Confetti key={burstKey} />}

        <div className="relative">
          {stale && (
            <p className="glass fade mb-4 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] text-white">
              <InfoIcon className="h-4 w-4 shrink-0" />
              Your inputs changed. Press Predict to update the result.
            </p>
          )}
          <div className={`transition-opacity duration-300 ${stale ? "opacity-60" : ""}`}>
            <div className="relative">
              <div className="absolute right-0 top-0">
                <Bib wave={withWave ? wave : null} />
              </div>
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    withWave ? "bg-sky-300/20 text-sky-100 ring-1 ring-sky-200/30" : "bg-white/10 text-blue-100 ring-1 ring-white/20"
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${withWave ? "bg-sky-300" : "bg-blue-200 dark:bg-blue-500/40"}`} />
                  {withWave ? "With starting wave" : "Without starting wave"}
                </span>
                <p className="mt-5 text-sm font-medium text-blue-200">Predicted finishing time</p>
                <p className="glow-text whitespace-nowrap font-display text-[2.75rem] font-bold leading-tight tracking-tight tabular-nums sm:text-[3.4rem]">{formatDuration(shown)}</p>
                <p className="mt-1 text-sm tabular-nums text-blue-200">({formatMinutes(result.prediction_min)} minutes)</p>
              </div>
            </div>

            <div className="rise mt-5" style={{ animationDelay: "450ms" }}>
              <p className="font-display text-xl font-bold text-amber-200">{mood.title}</p>
              <p className="text-sm text-blue-100">{mood.text}</p>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { icon: TimerIcon, value: pace(result.prediction_min), unit: "min/km", label: "Avg pace, 32 km" },
                { icon: GaugeIcon, value: speed.toFixed(1), unit: "km/h", label: "Avg speed, 32 km" },
                { icon: FlagIcon, value: `${Math.round(result.interval.lower)}–${Math.round(result.interval.upper)}`, unit: "min", label: `${coverage}% range` },
              ].map(({ icon: Icon, value, unit, label }, i) => (
                <div key={label} className="rise rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10" style={{ animationDelay: `${520 + i * 80}ms` }}>
                  <Icon className="h-4 w-4 text-sky-300" />
                  <p className="mt-2 font-display text-lg font-bold leading-none tabular-nums">
                    {value} <span className="text-[11px] font-medium text-blue-200">{unit}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-blue-200/90">{label}</p>
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>

      <div className={`p-6 transition-opacity duration-300 sm:p-7 ${stale ? "opacity-60" : ""}`}>
        <p className="text-sm text-slate-700 dark:text-slate-200">
          Likely between <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-50">{Math.round(result.interval.lower)}</span> and{" "}
          <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-50">{Math.round(result.interval.upper)}</span> min{" "}
          <span className="text-slate-500 dark:text-slate-400">({coverage}% interval)</span>
        </p>
        <div className="mt-3">
          <IntervalBar lower={result.interval.lower} upper={result.interval.upper} prediction={result.prediction_min} baseline={result.baseline_min} />
        </div>

        {result.warnings.length > 0 && (
          <div role="note" className="mt-6 flex gap-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 p-3.5 text-[13px] leading-relaxed text-amber-900 dark:text-amber-100 ring-1 ring-amber-200 dark:ring-amber-400/30">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <ul className="space-y-1">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <Highlights explanation={result.explanation} />

        <div className="mt-7 border-t border-slate-100 dark:border-white/10 pt-6">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-50">What moved your prediction</h3>
          <p className="mb-4 mt-1 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
            Bars show how much each factor moved your prediction away from the model's average prediction ({Math.round(result.baseline_min)} min).
            They describe the model, not the effect of changing your training.
          </p>
          <ContributionChart explanation={result.explanation} />
        </div>

        <a
          href="#explore"
          className="mt-7 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3.5 text-sm font-semibold text-blue-800 ring-1 ring-blue-100 transition hover:ring-blue-300 dark:from-blue-500/10 dark:to-indigo-500/10 dark:text-sky-200 dark:ring-blue-400/20"
        >
          <span>Compare with and without a wave, and try what-ifs</span>
          <span aria-hidden="true" className="text-lg">↓</span>
        </a>
      </div>
    </div>
  );
}
