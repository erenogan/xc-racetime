import { useEffect, useState } from "react";
import type { Contribution } from "../types";
import { formatSigned, formatValue } from "../format";

const MAX_BARS = 8;

interface Row {
  key: string;
  label: string;
  value?: string;
  minutes: number;
  isOther: boolean;
}

/** Top 8 contributions by absolute value; the rest are added up as "Other factors". */
export function buildRows(explanation: Contribution[]): Row[] {
  const sorted = [...explanation].sort((a, b) => Math.abs(b.contribution_min) - Math.abs(a.contribution_min));
  const rows: Row[] = sorted.slice(0, MAX_BARS).map((c) => ({
    key: c.feature,
    label: c.label,
    value: formatValue(c.value),
    minutes: c.contribution_min,
    isOther: false,
  }));
  const rest = sorted.slice(MAX_BARS);
  if (rest.length > 0) {
    const sum = rest.reduce((acc, c) => acc + c.contribution_min, 0);
    rows.push({ key: "_other", label: `Other factors (${rest.length})`, minutes: Math.round(sum * 10) / 10, isOther: true });
  }
  return rows;
}

export default function ContributionChart({ explanation }: { explanation: Contribution[] }) {
  const rows = buildRows(explanation);
  const scale = Math.max(...rows.map((r) => Math.abs(r.minutes)), 0.1);
  const [grown, setGrown] = useState(false);

  useEffect(() => {
    setGrown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setGrown(true)));
    return () => cancelAnimationFrame(id);
  }, [explanation]);

  return (
    <div>
      <div className="mb-2 grid grid-cols-1 gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_4.25rem] sm:gap-3">
        <span className="hidden sm:block" />
        <span className="flex justify-between">
          <span className="whitespace-nowrap text-emerald-700 dark:text-emerald-400">− Lowers</span>
          <span className="whitespace-nowrap text-rose-700 dark:text-rose-400">Raises +</span>
        </span>
        <span className="hidden text-right sm:block">min</span>
      </div>
      <ul className="space-y-1.5">
        {rows.map((r, i) => {
          const width = `${(Math.abs(r.minutes) / scale) * 100}%`;
          const faster = r.minutes < 0;
          const color = faster ? "text-emerald-700 dark:text-emerald-400" : r.minutes > 0 ? "text-rose-700 dark:text-rose-400" : "text-slate-500 dark:text-slate-400";
          const effect = faster ? "lowers" : "raises";
          return (
            <li
              key={r.key}
              aria-label={`${r.label}${r.value ? ` ${r.value}` : ""}: ${effect} the prediction by ${Math.abs(r.minutes).toFixed(1)} minutes`}
              className="grid grid-cols-[minmax(0,1fr)_4rem] items-center gap-x-3 gap-y-1 rounded-lg py-1 text-sm sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_4.25rem]"
            >
              <span className={`order-1 truncate ${r.isOther ? "italic text-slate-500 dark:text-slate-400" : "text-slate-700 dark:text-slate-200"}`} title={r.label}>
                {r.label}
                {r.value !== undefined && <span className="ml-1.5 text-xs tabular-nums text-slate-400 dark:text-slate-500">{r.value}</span>}
              </span>
              <span className="relative order-3 col-span-2 flex h-5 items-center sm:order-2 sm:col-span-1" aria-hidden="true">
                <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300 dark:bg-slate-600" />
                <span className="flex h-3 w-1/2 justify-end">
                  {faster && (
                    <span
                      className={`h-full rounded-l-full ${r.isOther ? "bg-emerald-300" : "bg-emerald-500"} transition-[width] duration-700 ease-out-soft`}
                      style={{ width: grown ? width : "0%", transitionDelay: `${i * 45}ms` }}
                    />
                  )}
                </span>
                <span className="flex h-3 w-1/2">
                  {r.minutes > 0 && (
                    <span
                      className={`h-full rounded-r-full ${r.isOther ? "bg-rose-300" : "bg-rose-500"} transition-[width] duration-700 ease-out-soft`}
                      style={{ width: grown ? width : "0%", transitionDelay: `${i * 45}ms` }}
                    />
                  )}
                </span>
              </span>
              <span className={`order-2 text-right font-semibold tabular-nums sm:order-3 ${color}`}>{formatSigned(r.minutes)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
