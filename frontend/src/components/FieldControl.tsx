import { useId } from "react";
import type { ChangeEvent } from "react";
import type { FieldMeta } from "../types";
import { normalizeOptions, rangeHint } from "../fields";
import { AlertIcon, ChevronDownIcon } from "./Icons";

interface FieldControlProps {
  field: FieldMeta;
  value: string;
  error?: string;
  onChange: (name: string, value: string) => void;
}

function Message({ id, error, hint }: { id: string; error?: string; hint: string }) {
  if (error) {
    return (
      <p id={id} className="fade mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-rose-600 dark:text-rose-400">
        <AlertIcon className="mt-px h-4 w-4 shrink-0" />
        {error}
      </p>
    );
  }
  return (
    <p id={id} className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
      {hint}
    </p>
  );
}

const inputBase =
  "h-11 w-full rounded-xl border bg-white dark:bg-slate-900 text-[15px] text-slate-900 dark:text-slate-50 shadow-sm shadow-slate-900/[0.02] transition " +
  "placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-4";
const ok = "border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 focus:border-blue-600 focus:ring-blue-100 dark:focus:ring-blue-500/30";
const bad = "border-rose-400 dark:border-rose-500 focus:border-rose-500 focus:ring-rose-100 dark:focus:ring-rose-500/30";

export default function FieldControl({ field, value, error, onChange }: FieldControlProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  const options = normalizeOptions(field);
  const invalid = Boolean(error);

  // Two or three options: segmented buttons (radio group). More: a select.
  if (options.length > 0 && options.length <= 3) {
    return (
      <fieldset id={`field-${field.name}`} aria-describedby={msgId}>
        <legend className="mb-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">{field.label}</legend>
        <div className={`grid h-11 grid-flow-col auto-cols-fr gap-1 rounded-xl p-1 ring-1 ${invalid ? "ring-rose-400 dark:ring-rose-500" : "ring-slate-300 dark:ring-white/15"} bg-slate-100/70 dark:bg-slate-800/70`}>
          {options.map((o) => {
            const checked = value === o.value;
            return (
              <label
                key={o.value}
                className={`relative grid cursor-pointer place-items-center rounded-lg text-sm font-medium transition duration-200 has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blue-100 ${
                  checked ? "bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-300 shadow-sm ring-1 ring-slate-200 dark:ring-white/10" : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <input
                  type="radio"
                  name={field.name}
                  value={o.value}
                  checked={checked}
                  onChange={() => onChange(field.name, o.value)}
                  className="sr-only"
                />
                {o.label}
              </label>
            );
          })}
        </div>
        <Message id={msgId} error={error} hint="Required" />
      </fieldset>
    );
  }

  if (options.length > 0) {
    return (
      <div id={`field-${field.name}`}>
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-100">
          {field.label}
        </label>
        <div className="relative">
          <select
            id={id}
            value={value}
            aria-invalid={invalid}
            aria-describedby={msgId}
            onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(field.name, e.target.value)}
            className={`${inputBase} ${invalid ? bad : ok} appearance-none pl-3.5 pr-10 ${value === "" ? "text-slate-400 dark:text-slate-500" : ""}`}
          >
            <option value="" disabled>
              Select…
            </option>
            {options.map((o) => (
              <option key={o.value} value={o.value} className="text-slate-900 dark:text-slate-50">
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
        </div>
        <Message id={msgId} error={error} hint="Required" />
      </div>
    );
  }

  return (
    <div id={`field-${field.name}`}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium leading-snug text-slate-800 dark:text-slate-100">
        {field.label}
      </label>
      <div className="relative">
        <input
          id={id}
          type="text"
          inputMode={field.type === "int" ? "numeric" : "decimal"}
          autoComplete="off"
          value={value}
          aria-invalid={invalid}
          aria-describedby={msgId}
          onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(field.name, e.target.value)}
          className={`${inputBase} ${invalid ? bad : ok} pl-3.5 ${field.unit ? "pr-16" : "pr-3.5"} tabular-nums`}
        />
        {field.unit && (
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-500 dark:text-slate-400">{field.unit}</span>
        )}
      </div>
      <Message id={msgId} error={error} hint={rangeHint(field)} />
    </div>
  );
}
