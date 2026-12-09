import { useId } from "react";
import type { FieldMeta } from "../types";
import { WAVE_DESCRIPTIONS } from "../fields";
import { AlertIcon } from "./Icons";

interface WaveSectionProps {
  field: FieldMeta;
  enabled: boolean;
  value: string;
  error?: string;
  onToggle: (on: boolean) => void;
  onChange: (value: string) => void;
}

export default function WaveSection({ field, enabled, value, error, onToggle, onChange }: WaveSectionProps) {
  const id = useId();
  const min = field.min ?? 1;
  const max = field.max ?? 7;
  const waves = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const selected = value === "" ? null : Number(value);

  return (
    <div id="field-wave" className="rounded-2xl bg-slate-50 dark:bg-slate-800/50 p-4 ring-1 ring-slate-200 dark:ring-white/10 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p id={`${id}-title`} className="text-sm font-semibold text-slate-900 dark:text-slate-50">
            Do you know your starting wave?
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
            Only registered BMT skiers have one. With a wave the prediction is more precise and the range is narrower.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby={`${id}-title`}
          onClick={() => onToggle(!enabled)}
          className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${
            enabled ? "bg-blue-700" : "bg-slate-300 dark:bg-slate-600"
          }`}
        >
          <span
            className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 ease-out-soft ${
              enabled ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <div className={`grid transition-[grid-template-rows,opacity] duration-400 ease-out-soft ${enabled ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
        <div className="overflow-hidden">
          <div className="pt-4">
          <fieldset disabled={!enabled} aria-describedby={`${id}-desc`}>
            <legend className="mb-2 text-sm font-medium text-slate-800 dark:text-slate-100">{field.label}</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {waves.map((w) => {
                const checked = selected === w;
                return (
                  <label
                    key={w}
                    title={WAVE_DESCRIPTIONS[w]}
                    className={`grid h-11 cursor-pointer place-items-center rounded-xl text-[15px] font-semibold tabular-nums ring-1 transition duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-100 ${
                      checked
                        ? "bg-blue-700 text-white ring-blue-700 shadow-md shadow-blue-700/25"
                        : error
                          ? "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 ring-rose-400 dark:ring-rose-500 hover:bg-slate-50 dark:hover:bg-slate-800"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 ring-slate-300 dark:ring-white/15 hover:ring-slate-400 dark:hover:ring-slate-500"
                    }`}
                  >
                    <input type="radio" name="wave" value={w} checked={checked} onChange={() => onChange(String(w))} className="sr-only" />
                    <span className="sr-only">Wave </span>
                    {w}
                  </label>
                );
              })}
            </div>
            <div id={`${id}-desc`} className="mt-2 min-h-5 text-[13px]">
              {error ? (
                <span className="fade flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                  <AlertIcon className="h-4 w-4" />
                  {error}
                </span>
              ) : selected !== null ? (
                <span key={selected} className="fade text-slate-600 dark:text-slate-300">
                  Wave {selected}: <span className="font-medium text-slate-800 dark:text-slate-100">{WAVE_DESCRIPTIONS[selected] ?? ""}</span>
                </span>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">Choose the wave printed on your race bib.</span>
              )}
            </div>
          </fieldset>
          </div>
          <details className="group mt-3 text-[13px] text-slate-600 dark:text-slate-300">
            <summary className="cursor-pointer list-none font-medium text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200">
              <span className="underline decoration-blue-300 dark:decoration-blue-500 underline-offset-4">What is a starting wave?</span>
            </summary>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-white dark:bg-slate-900 p-3 ring-1 ring-slate-200 dark:ring-white/10">
              <dt className="font-semibold text-slate-800 dark:text-slate-100">1</dt><dd>Elite men</dd>
              <dt className="font-semibold text-slate-800 dark:text-slate-100">2</dt><dd>Elite women</dd>
              <dt className="font-semibold text-slate-800 dark:text-slate-100">3</dt><dd>Fastest qualifiers (men and women)</dd>
              <dt className="font-semibold text-slate-800 dark:text-slate-100">4</dt><dd>Next fastest qualifiers</dd>
              <dt className="font-semibold text-slate-800 dark:text-slate-100">5–7</dt><dd>Open entry, first come first served; usually less experienced skiers</dd>
            </dl>
          </details>
        </div>
      </div>
    </div>
  );
}
