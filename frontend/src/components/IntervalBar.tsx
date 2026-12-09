import { formatMinutes } from "../format";

interface IntervalBarProps {
  lower: number;
  upper: number;
  prediction: number;
  baseline: number;
}

/** Horizontal bar with the interval, the predicted time and the model's average prediction. The scale adapts to each result. */
export default function IntervalBar({ lower, upper, prediction, baseline }: IntervalBarProps) {
  const lo = Math.min(lower, baseline, prediction);
  const hi = Math.max(upper, baseline, prediction);
  const pad = Math.max((hi - lo) * 0.14, 4);
  const min = lo - pad;
  const max = hi + pad;
  const pct = (x: number) => `${((x - min) / (max - min)) * 100}%`;

  return (
    <div>
      <div className="relative h-14" aria-hidden="true">
        <div className="absolute inset-x-0 top-7 h-2 rounded-full bg-slate-100 dark:bg-slate-800" />
        <div
          className="absolute top-6 h-4 rounded-full bg-gradient-to-r from-blue-200 via-blue-300 to-blue-200 ring-1 ring-blue-300/70 transition-all duration-700 ease-out-soft"
          style={{ left: pct(lower), width: `calc(${pct(upper)} - ${pct(lower)})` }}
        />
        <div className="absolute top-4 h-8 border-l-2 border-dashed border-slate-400 transition-all duration-700 ease-out-soft" style={{ left: pct(baseline) }} />
        <div className="absolute top-0 -translate-x-1/2 transition-all duration-700 ease-out-soft" style={{ left: pct(prediction) }}>
          <div className="flex flex-col items-center">
            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white dark:bg-white dark:text-slate-900">{formatMinutes(prediction)}</span>
            <span className="mt-0.5 h-3 w-0.5 bg-slate-900 dark:bg-white" />
            <span className="h-4 w-4 rounded-full border-[3px] border-white bg-blue-700 dark:border-slate-900 dark:bg-blue-400 shadow ring-1 ring-blue-700" />
          </div>
        </div>
      </div>
      <div className="relative mt-1 h-4 text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300" aria-hidden="true">
        <span className="absolute -translate-x-1/2 transition-all duration-700 ease-out-soft" style={{ left: pct(lower) }}>
          {Math.round(lower)}
        </span>
        <span className="absolute -translate-x-1/2 transition-all duration-700 ease-out-soft" style={{ left: pct(upper) }}>
          {Math.round(upper)}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-5 rounded-full bg-blue-300 ring-1 ring-blue-300/70" />
          Likely range
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 border-l-2 border-dashed border-slate-400" />
          Model's average prediction: {Math.round(baseline)} min
        </span>
      </div>
    </div>
  );
}
