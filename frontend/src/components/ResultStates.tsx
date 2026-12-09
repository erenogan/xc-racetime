import { AlertIcon, RefreshIcon } from "./Icons";

export function EmptyState() {
  return (
    <div className="fade flex flex-col items-center px-4 py-10 text-center">
      <svg viewBox="0 0 220 110" className="w-56 text-slate-300" aria-hidden="true">
        <path d="M10 95 L70 35 L100 65 L130 30 L210 95" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M58 47 L70 35 L82 47" fill="none" stroke="#93c5fd" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M120 40 L130 30 L140 40" fill="none" stroke="#93c5fd" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M20 100 C 70 92, 120 104, 200 98" fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" />
      </svg>
      <p className="mt-5 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">Your prediction will appear here</p>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-500 dark:text-slate-400">
        Fill in the form and press <span className="font-medium text-slate-700 dark:text-slate-200">Predict race time</span>, or try{" "}
        <span className="font-medium text-slate-700 dark:text-slate-200">Fill example</span> to see how it works.
      </p>
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="fade" role="status" aria-label="Calculating your prediction">
      <div className="shimmer h-6 w-40 rounded-full" />
      <div className="shimmer mt-6 h-4 w-36 rounded" />
      <div className="shimmer mt-3 h-14 w-64 rounded-xl" />
      <div className="shimmer mt-3 h-4 w-32 rounded" />
      <div className="shimmer mt-8 h-4 w-56 rounded" />
      <div className="shimmer mt-4 h-4 w-full rounded-full" />
      <div className="mt-8 space-y-3">
        {[90, 75, 60, 52, 40, 32].map((w) => (
          <div key={w} className="flex items-center gap-3">
            <div className="shimmer h-3 w-24 rounded" />
            <div className="shimmer h-3 rounded" style={{ width: `${w}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="fade flex flex-col items-center px-4 py-10 text-center" role="alert">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 ring-1 ring-rose-100 dark:ring-rose-400/20">
        <AlertIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 font-display text-lg font-semibold text-slate-900 dark:text-slate-50">Something went wrong</p>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-300">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 transition hover:bg-slate-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-slate-300 active:scale-[0.98]"
      >
        <RefreshIcon className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}
