import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { FieldMeta, PredictRequest, PredictResponse } from "../types";
import { predict } from "../api";
import { formatDuration, formatSigned } from "../format";
import { InfoIcon, SlidersIcon, Spinner } from "./Icons";

/** Inputs the user can play with. Labels, units and ranges still come from /api/meta. */
const KNOBS = ["weekly_hours_xc", "weekly_hours_strength", "weekly_hours_other"];
const DEBOUNCE_MS = 400;

type Live = { status: "idle" } | { status: "loading"; last?: PredictResponse } | { status: "done"; result: PredictResponse } | { status: "error" };

interface WhatIfProps {
  baseRequest: PredictRequest;
  mainResult: PredictResponse;
  fields: FieldMeta[];
}

export default function WhatIf({ baseRequest, mainResult, fields }: WhatIfProps) {
  const knobs = KNOBS.map((n) => fields.find((f) => f.name === n)).filter((f): f is FieldMeta => f !== undefined);
  const initial = () => Object.fromEntries(knobs.map((f) => [f.name, Number(baseRequest[f.name] ?? f.min ?? 0)]));
  const [values, setValues] = useState<Record<string, number>>(initial);
  const [live, setLive] = useState<Live>({ status: "idle" });
  const reqId = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  // A new main prediction resets the sliders.
  useEffect(() => {
    setValues(initial());
    setLive({ status: "idle" });
  }, [baseRequest]);

  const changed = knobs.some((f) => values[f.name] !== Number(baseRequest[f.name]));

  useEffect(() => {
    window.clearTimeout(timer.current);
    if (!changed) {
      setLive({ status: "idle" });
      return;
    }
    setLive((prev) => ({ status: "loading", last: prev.status === "done" ? prev.result : prev.status === "loading" ? prev.last : undefined }));
    timer.current = window.setTimeout(async () => {
      const id = ++reqId.current;
      try {
        const result = await predict({ ...baseRequest, ...values });
        if (id === reqId.current) setLive({ status: "done", result });
      } catch {
        if (id === reqId.current) setLive({ status: "error" });
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer.current);
  }, [values]);

  const shown = live.status === "done" ? live.result : live.status === "loading" ? live.last : undefined;
  const current = changed && shown ? shown : mainResult;
  const delta = current.prediction_min - mainResult.prediction_min;

  return (
    <section className="card rise flex flex-col p-5 sm:p-7" style={{ animationDelay: "80ms" }} aria-labelledby="whatif-title">
      <div className="flex items-start gap-3.5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-900/10">
          <SlidersIcon className="h-5 w-5" />
        </span>
        <div>
          <h3 id="whatif-title" className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50">
            What if…?
          </h3>
          <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">Move the sliders and see how the model's prediction responds.</p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        {knobs.map((f) => {
          const min = f.min ?? 0;
          const max = f.max ?? 20;
          const v = values[f.name] ?? min;
          const base = Number(baseRequest[f.name]);
          const fill = ((v - min) / (max - min)) * 100;
          return (
            <div key={f.name}>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={`whatif-${f.name}`} className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {f.label}
                </label>
                <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                  {v} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{f.unit}</span>
                  {v !== base && <span className="ml-1.5 text-xs font-medium text-slate-400 dark:text-slate-500">(was {base})</span>}
                </span>
              </div>
              <input
                id={`whatif-${f.name}`}
                type="range"
                min={min}
                max={max}
                step={0.5}
                value={v}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setValues((prev) => ({ ...prev, [f.name]: Number(e.target.value) }))}
                className="range mt-2 w-full"
                style={{ ["--fill" as string]: `${fill}%` }}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-slate-900 to-blue-950 p-4 text-white ring-1 ring-white/10">
        <div>
          <p className="text-xs font-medium text-blue-200">{changed ? "Model's prediction with these answers" : "Model's prediction"}</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatDuration(current.prediction_min)}</p>
          <p className="text-xs tabular-nums text-blue-200">
            {Math.round(current.interval.lower)}–{Math.round(current.interval.upper)} min likely
          </p>
        </div>
        <div className="text-right">
          {live.status === "loading" ? (
            <Spinner className="h-6 w-6 text-sky-300" />
          ) : changed && live.status === "done" ? (
            <>
            <span className="block text-[11px] text-blue-200">Prediction changes by</span>
            <span
              className={`fade mt-1 inline-flex rounded-full px-3 py-1 text-sm font-bold tabular-nums ${
                delta < 0 ? "bg-emerald-400/20 text-emerald-300" : delta > 0 ? "bg-rose-400/20 text-rose-300" : "bg-white/10 text-blue-100"
              }`}
            >
              {formatSigned(delta)} min
            </span>
            </>
          ) : live.status === "error" ? (
            <span className="text-xs text-rose-300">Service unavailable</span>
          ) : (
            <span className="text-xs text-blue-200">Move a slider</span>
          )}
          {changed && (
            <button
              type="button"
              onClick={() => setValues(initial())}
              className="mt-2 block text-xs font-medium text-sky-300 underline underline-offset-4 hover:text-sky-200"
            >
              Back to my values
            </button>
          )}
        </div>
      </div>

      <p className="mt-4 flex gap-2 text-[12px] leading-relaxed text-slate-500 dark:text-slate-400">
        <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
        This shows how the model, trained on 2013 survey data, responds to different answers. It reflects associations in that
        data, not the effect of changing your training, and it is not a training plan. The overall training level stays as you
        entered it, so the prediction often changes only a little.
      </p>
    </section>
  );
}
