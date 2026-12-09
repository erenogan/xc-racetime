import { InfoIcon } from "./Icons";

export default function Disclaimer() {
  return (
    <aside className="flex gap-3 rounded-2xl bg-white/70 dark:bg-slate-900/60 p-4 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 ring-1 ring-slate-200 dark:ring-white/10 sm:p-5">
      <InfoIcon className="mt-0.5 h-5 w-5 shrink-0 text-slate-400 dark:text-slate-500" />
      <p>
        This tool is for educational purposes. Predictions are based on 2013 BMT data and may not generalize to other races.
        It is not medical or training advice.
      </p>
    </aside>
  );
}
