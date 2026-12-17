import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FieldMeta, PredictRequest, PredictResponse } from "./types";
import { ApiError, FORM_ERROR_KEY, SERVICE_UNAVAILABLE, USE_MOCK, getHealth, getMeta, predict } from "./api";
import { softWarnings, validateForm } from "./schema";
import type { FieldErrors, FormValues } from "./schema";
import { WAVE_FIELD } from "./fields";
import { EXAMPLE_VALUES } from "./example";
import Hero from "./components/Hero";
import type { ServiceStatus } from "./components/Hero";
import PredictionForm from "./components/PredictionForm";
import ResultCard from "./components/ResultCard";
import { EmptyState, ErrorState, LoadingState } from "./components/ResultStates";
import Disclaimer from "./components/Disclaimer";
import ScenarioCompare from "./components/ScenarioCompare";
import WhatIf from "./components/WhatIf";
import SkiIntro from "./components/SkiIntro";
import { useTheme } from "./theme";
import { RefreshIcon } from "./components/Icons";

type MetaState = { status: "loading" } | { status: "error" } | { status: "ready"; fields: FieldMeta[] };
type PredictState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; result: PredictResponse; request: PredictRequest; values: FormValues; waveOn: boolean };

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card p-6">
          <div className="shimmer h-6 w-48 rounded" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {[0, 1, 2, 3].map((j) => (
              <div key={j}>
                <div className="shimmer h-4 w-32 rounded" />
                <div className="shimmer mt-2 h-11 rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [meta, setMeta] = useState<MetaState>({ status: "loading" });
  const [service, setService] = useState<ServiceStatus>({ state: "checking" });
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [waveOn, setWaveOn] = useState(false);
  const [state, setState] = useState<PredictState>({ status: "idle" });
  const lastRequest = useRef<PredictRequest | null>(null);
  const resultRef = useRef<HTMLElement | null>(null);
  const requestId = useRef(0);

  const loadMeta = useCallback(() => {
    setMeta({ status: "loading" });
    setService({ state: "checking" });
    getHealth()
      .then((h) => setService({ state: "online", version: h.model_version }))
      .catch(() => setService({ state: "offline" }));
    getMeta()
      .then((m) => setMeta({ status: "ready", fields: m.fields }))
      .catch(() => setMeta({ status: "error" }));
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const fields = meta.status === "ready" ? meta.fields : [];
  const hints = useMemo(() => softWarnings(values, waveOn), [values, waveOn]);

  const stale =
    state.status === "success" &&
    (state.waveOn !== waveOn || fields.some((f) => (state.values[f.name] ?? "") !== (values[f.name] ?? "")));

  function clearError(name: string) {
    setErrors((prev) => {
      if (!(name in prev) && !(FORM_ERROR_KEY in prev)) return prev;
      const next = { ...prev };
      delete next[name];
      delete next[FORM_ERROR_KEY];
      return next;
    });
  }

  function handleChange(name: string, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    clearError(name);
    // The BMT rule is reported on bmt_races_10y: editing either field clears it.
    if (name === "bmt_races_5y") clearError("bmt_races_10y");
  }

  function handleToggleWave(on: boolean) {
    setWaveOn(on);
    clearError(WAVE_FIELD);
  }

  async function send(request: PredictRequest, sentValues: FormValues, sentWaveOn: boolean) {
    const id = ++requestId.current;
    lastRequest.current = request;
    setState({ status: "loading" });
    // On narrow screens the result card is below the form: bring it into view.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    try {
      const result = await predict(request);
      if (id !== requestId.current) return;
      setState({ status: "success", result, request, values: sentValues, waveOn: sentWaveOn });
    } catch (err) {
      if (id !== requestId.current) return;
      if (err instanceof ApiError && err.kind === "validation") {
        setErrors(err.fieldErrors);
        setState({ status: "idle" });
      } else {
        setState({ status: "error", message: err instanceof ApiError ? err.message : SERVICE_UNAVAILABLE });
      }
    }
  }

  function handleSubmit() {
    if (state.status === "loading") return;
    const check = validateForm(fields, values, waveOn);
    if (!check.ok) {
      setErrors(check.errors);
      const first = Object.keys(check.errors)[0];
      const el = document.getElementById(`field-${first}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
      return;
    }
    setErrors({});
    void send(check.request, { ...values }, waveOn);
  }

  function handleRetry() {
    if (lastRequest.current) void send(lastRequest.current, { ...values }, waveOn);
  }

  function handleFillExample() {
    setValues({ ...EXAMPLE_VALUES });
    setWaveOn(false);
    setErrors({});
  }

  function handleReset() {
    requestId.current++;
    setValues({});
    setErrors({});
    setWaveOn(false);
    lastRequest.current = null;
    setState({ status: "idle" });
  }

  return (
    <div className="min-h-screen font-sans">
      <SkiIntro />
      <Hero status={service} mock={USE_MOCK} theme={theme} onToggleTheme={toggleTheme} />

      <main className="relative z-10 mx-auto -mt-24 max-w-7xl px-5 pb-12 sm:-mt-28 sm:px-8">
        {meta.status === "error" ? (
          <div className="card mx-auto mt-8 max-w-lg p-8 text-center">
            <p className="font-display text-lg font-semibold">The form could not be loaded</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{SERVICE_UNAVAILABLE}</p>
            <button
              type="button"
              onClick={loadMeta}
              className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300"
            >
              <RefreshIcon className="h-4 w-4" />
              Try again
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-8">
            <div>
              {meta.status === "loading" ? (
                <FormSkeleton />
              ) : (
                <PredictionForm
                  fields={fields}
                  values={values}
                  errors={errors}
                  formError={errors[FORM_ERROR_KEY]}
                  hints={hints}
                  waveOn={waveOn}
                  loading={state.status === "loading"}
                  onChange={handleChange}
                  onToggleWave={handleToggleWave}
                  onSubmit={handleSubmit}
                  onFillExample={handleFillExample}
                  onReset={handleReset}
                />
              )}
            </div>

            <section ref={resultRef} aria-labelledby="result-title" className="card rise scroll-mt-4 overflow-hidden" style={{ animationDelay: "120ms" }}>
              <h2 id="result-title" className="sr-only">
                Your prediction
              </h2>
              {state.status !== "success" && (
                <div className="p-5 sm:p-7">
                  {state.status === "idle" && <EmptyState />}
                  {state.status === "loading" && <LoadingState />}
                  {state.status === "error" && <ErrorState message={state.message} onRetry={handleRetry} />}
                </div>
              )}
              {state.status === "success" && (
                <ResultCard
                  result={state.result}
                  stale={stale}
                  wave={state.waveOn && state.values[WAVE_FIELD] ? Number(state.values[WAVE_FIELD]) : null}
                />
              )}
            </section>
          </div>
        )}

        {state.status === "success" && (
          <section id="explore" className="mt-10 scroll-mt-6" aria-labelledby="explore-title">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700 dark:text-sky-300">Explore</p>
                <h2 id="explore-title" className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
                  Play with your prediction
                </h2>
              </div>
              {stale && <p className="text-[13px] text-slate-500 dark:text-slate-400">Based on your last prediction. Press Predict to refresh.</p>}
            </div>
            <div className={`grid grid-cols-1 gap-6 transition-opacity duration-300 lg:grid-cols-2 lg:gap-8 ${stale ? "opacity-60" : ""}`}>
              <ScenarioCompare baseRequest={state.request} mainResult={state.result} waveField={fields.find((f) => f.name === WAVE_FIELD)} />
              <WhatIf baseRequest={state.request} mainResult={state.result} fields={fields} />
            </div>
          </section>
        )}

        <div className="mt-8">
          <Disclaimer />
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-white/10 bg-white/60 dark:bg-slate-900/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-5 py-6 text-[13px] text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="font-medium text-slate-700 dark:text-slate-200">CENG499 Graduation Project · Hasan Kalyoncu University</p>
          <p>Eren Oğan · Enes Güzel · Hamza Karayiğit — Supervisor: Dr. Shahaboddin Daneshvar</p>
        </div>
      </footer>
    </div>
  );
}
