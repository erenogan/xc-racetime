import type { FormEvent } from "react";
import type { FieldMeta } from "../types";
import type { FieldErrors, FormValues } from "../schema";
import { WAVE_FIELD, arrangeFields } from "../fields";
import FieldControl from "./FieldControl";
import WaveSection from "./WaveSection";
import { AlertIcon, ArrowRightIcon, CalendarIcon, CheckIcon, DumbbellIcon, ResetIcon, SparkIcon, Spinner, TrophyIcon, UserIcon } from "./Icons";

const GROUP_ICONS: Record<string, typeof UserIcon> = {
  about: UserIcon,
  experience: TrophyIcon,
  training: DumbbellIcon,
  season: CalendarIcon,
};

const GROUP_TINTS: Record<string, string> = {
  about: "from-sky-500 to-blue-600",
  experience: "from-amber-400 to-orange-500",
  training: "from-emerald-400 to-teal-600",
  season: "from-violet-500 to-indigo-600",
};

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const complete = done === total && total > 0;
  return (
    <div className="card sticky top-3 z-20 flex items-center gap-4 px-4 py-3 sm:px-5">
      <div
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums transition-colors duration-500 ${
          complete ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/30" : "bg-blue-50 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300 ring-1 ring-blue-100 dark:ring-blue-400/20"
        }`}
        aria-hidden="true"
      >
        {complete ? <CheckIcon className="h-5 w-5" /> : `${pct}%`}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">{complete ? "Race profile complete. Ready when you are!" : "Build your race profile"}</p>
          <p className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {done}/{total} answers
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Form progress">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-blue-600 to-indigo-600 transition-[width] duration-700 ease-out-soft"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

interface PredictionFormProps {
  fields: FieldMeta[];
  values: FormValues;
  errors: FieldErrors;
  formError?: string;
  hints: string[];
  waveOn: boolean;
  loading: boolean;
  onChange: (name: string, value: string) => void;
  onToggleWave: (on: boolean) => void;
  onSubmit: () => void;
  onFillExample: () => void;
  onReset: () => void;
}

export default function PredictionForm(props: PredictionFormProps) {
  const { fields, values, errors, formError, hints, waveOn, loading, onChange, onToggleWave, onSubmit, onFillExample, onReset } = props;
  const sections = arrangeFields(fields);
  const waveField = fields.find((f) => f.name === WAVE_FIELD);
  const errorCount = Object.keys(errors).length;
  const counted = fields.filter((f) => f.name !== WAVE_FIELD || waveOn);
  const done = counted.filter((f) => (values[f.name] ?? "").trim() !== "").length;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!loading) onSubmit();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      <ProgressBar done={done} total={counted.length} />
      {sections.map(({ group, fields: groupFields }, i) => (
        <section key={group.id} className="card rise p-5 sm:p-6" style={{ animationDelay: `${i * 60}ms` }} aria-labelledby={`sec-${group.id}`}>
          <div className="mb-5 flex items-center gap-3.5">
            {(() => {
              const Icon = GROUP_ICONS[group.id] ?? UserIcon;
              return (
                <span className={`relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br ${GROUP_TINTS[group.id] ?? "from-sky-500 to-blue-600"} text-white shadow-lg shadow-blue-900/10`}>
                  <Icon className="h-5 w-5" />
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white dark:bg-slate-900 font-display text-[10px] font-bold text-slate-700 dark:text-slate-200 ring-1 ring-slate-200 dark:ring-white/10">
                    {i + 1}
                  </span>
                </span>
              );
            })()}
            <div>
              <h2 id={`sec-${group.id}`} className="font-display text-lg font-semibold leading-tight text-slate-900 dark:text-slate-50">
                {group.title}
              </h2>
              <p className="mt-0.5 text-[13px] text-slate-500 dark:text-slate-400">{group.subtitle}</p>
            </div>
          </div>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {groupFields.map((f) => (
              <FieldControl key={f.name} field={f} value={values[f.name] ?? ""} error={errors[f.name]} onChange={onChange} />
            ))}
          </div>
          {group.id === "season" && waveField && (
            <div className="mt-5">
              <WaveSection
                field={waveField}
                enabled={waveOn}
                value={values[WAVE_FIELD] ?? ""}
                error={errors[WAVE_FIELD]}
                onToggle={onToggleWave}
                onChange={(v) => onChange(WAVE_FIELD, v)}
              />
            </div>
          )}
        </section>
      ))}

      {hints.length > 0 && (
        <div role="status" className="fade flex gap-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 p-4 text-[13px] leading-relaxed text-amber-900 dark:text-amber-100 ring-1 ring-amber-200 dark:ring-amber-400/30">
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Please double-check</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              {hints.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
            <p className="mt-1 text-amber-800/80 dark:text-amber-200/80">You can still predict; these combinations also occur in the training data.</p>
          </div>
        </div>
      )}

      {(formError || errorCount > 0) && (
        <p role="alert" className="fade flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400">
          <AlertIcon className="h-4 w-4" />
          {formError ?? `Please correct ${errorCount === 1 ? "the highlighted field" : `the ${errorCount} highlighted fields`}.`}
        </p>
      )}

      <div className="card flex flex-col-reverse gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onFillExample}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-blue-800 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-400/30 transition hover:bg-blue-50 dark:hover:bg-blue-500/10 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 dark:focus-visible:ring-blue-500/30 disabled:opacity-50"
          >
            <SparkIcon className="h-4 w-4" />
            Fill example
          </button>
          <button
            type="button"
            onClick={onReset}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-200 disabled:opacity-50"
          >
            <ResetIcon className="h-4 w-4" />
            Reset
          </button>
        </div>
        <button
          type="submit"
          disabled={loading}
          aria-busy={loading}
          className="shine group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 px-7 text-[15px] font-semibold text-white shadow-lg shadow-blue-700/30 transition duration-200 hover:shadow-xl hover:shadow-indigo-700/30 hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 active:scale-[0.98] disabled:cursor-wait disabled:bg-blue-600/80"
        >
          {loading ? <Spinner className="h-5 w-5" /> : null}
          {loading ? "Predicting…" : "Predict race time"}
          {!loading && <ArrowRightIcon className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
        </button>
      </div>
    </form>
  );
}
