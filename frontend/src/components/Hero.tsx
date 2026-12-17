import { useEffect, useMemo, useState } from "react";
import { MoonIcon, MountainIcon, QuoteIcon, SunIcon } from "./Icons";
import type { Theme } from "../theme";

export type ServiceStatus = { state: "checking" } | { state: "online"; version: string } | { state: "offline" };

const QUOTES = [
  "Every kilometre starts with a single push.",
  "Consistency beats intensity: the weeks add up.",
  "Ski your own race. The clock is just feedback.",
  "Strong legs, light poles, steady breath.",
  "Today's training is tomorrow's split time.",
  "The course is long. Patience is fast.",
  "Glide more, fight less.",
  "Cold air, warm heart, fast skis.",
];

const STATS = [
  { value: "32 km", label: "point-to-point skate" },
  { value: "369", label: "skiers in the model" },
  { value: "7", label: "starting waves" },
  { value: "2013", label: "Sun Valley, Idaho" },
];

function usePrefersReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    setReduce(mq.matches);
    const onChange = () => setReduce(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  return reduce;
}

function StatusPill({ status, mock }: { status: ServiceStatus; mock: boolean }) {
  const dot =
    status.state === "online" ? "bg-emerald-400 shadow-[0_0_10px] shadow-emerald-400" : status.state === "offline" ? "bg-rose-400" : "bg-amber-300 animate-pulse";
  const text =
    status.state === "online"
      ? `Model ${status.version} online${mock ? " · mock data" : ""}`
      : status.state === "offline"
        ? "Prediction service offline"
        : "Connecting…";
  return (
    <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-white">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      <span role="status">{text}</span>
    </span>
  );
}

function Snow({ count }: { count: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const size = 2 + ((i * 7) % 4);
        return {
          left: `${(i * 37 + 11) % 100}%`,
          size,
          duration: 9 + ((i * 13) % 9),
          delay: -((i * 1.7) % 14),
          drift: ((i % 5) - 2) * 18,
          opacity: 0.45 + ((i * 3) % 5) / 10,
        };
      }),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ["--drift" as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

/** Original illustration: dawn over three mountain ranges, pines and a groomed track with a skier. */
const PALETTE = {
  night: {
    sky: ["#0a1533", "#1b357a", "#5876c0", "#f2b890", "#ffd9b0"],
    sunY: 420, sunCore: "#fff1d6", far: ["#6f87c4", "#8aa0d6"], farCap: "#eef3ff", mid: "#40589a", midCap: "#e6edfc", near: "#203466", pine: "#122149", stars: 0.7,
  },
  day: {
    sky: ["#2e6fd6", "#4f8fe6", "#8cc0f4", "#d9ecff", "#fff6e6"],
    sunY: 190, sunCore: "#fffbea", far: ["#a9bfe8", "#c3d4f2"], farCap: "#ffffff", mid: "#7d97d2", midCap: "#f8fbff", near: "#4a67a8", pine: "#2c4a86", stars: 0,
  },
};

function Scene({ animate, day }: { animate: boolean; day: boolean }) {
  const c = day ? PALETTE.day : PALETTE.night;
  const track = "M-40 520 C 200 470, 380 545, 640 500 S 1060 455, 1500 505";
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.sky[0]} />
          <stop offset="0.42" stopColor={c.sky[1]} />
          <stop offset="0.68" stopColor={c.sky[2]} />
          <stop offset="0.86" stopColor={c.sky[3]} />
          <stop offset="1" stopColor={c.sky[4]} />
        </linearGradient>
        <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="0.35" stopColor="#ffd59a" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffb36b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe8fb" />
        </linearGradient>
        <linearGradient id="far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.far[0]} />
          <stop offset="1" stopColor={c.far[1]} />
        </linearGradient>
      </defs>
      <rect width="1440" height="600" fill="url(#sky)" />
      <g fill="#ffffff" opacity={c.stars}>
        {[[120, 60, 1.2], [260, 120, 0.8], [420, 40, 1], [610, 95, 0.7], [820, 50, 1.1], [990, 120, 0.8], [1180, 70, 1.3], [1330, 140, 0.9], [70, 170, 0.7], [720, 170, 0.6]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} opacity={0.7}>
            {animate && <animate attributeName="opacity" values="0.2;0.9;0.2" dur={`${3 + (i % 4)}s`} repeatCount="indefinite" />}
          </circle>
        ))}
      </g>
      <circle cx="1090" cy={c.sunY} r="160" fill="url(#sun)" />
      <circle cx="1090" cy={c.sunY} r="42" fill={c.sunCore} />
      <g transform="translate(0 78)">
      {/* far range */}
      <path d="M0 430 L120 330 L200 380 L320 268 L430 360 L540 300 L640 372 L760 255 L880 350 L980 300 L1100 380 L1220 290 L1340 360 L1440 318 L1440 600 L0 600Z" fill="url(#far)" opacity="0.9" />
      <path d="M320 268 L292 294 L310 290 L322 300 L338 288 L350 294Z M760 255 L732 282 L752 276 L764 288 L780 276 L792 282Z M1220 290 L1196 312 L1214 308 L1224 318 L1238 306 L1248 312Z" fill={c.farCap} opacity="0.9" />
      {/* mid range */}
      <path d="M0 470 L90 410 L190 452 L300 360 L420 448 L520 398 L610 455 L720 380 L830 450 L950 372 L1070 455 L1180 405 L1300 462 L1440 400 L1440 600 L0 600Z" fill={c.mid} />
      <path d="M300 360 L272 386 L292 382 L304 394 L318 380 L332 388Z M720 380 L694 404 L714 400 L724 410 L738 398 L750 404Z M950 372 L924 396 L942 392 L954 404 L968 390 L980 396Z" fill={c.midCap} />
      </g>
      <g transform="translate(0 28)">
      {/* near hills with pines */}
      <path d="M0 500 C 160 462, 300 488, 460 470 S 760 452, 940 476 S 1240 462, 1440 482 L1440 600 L0 600Z" fill={c.near} />
      <g fill={c.pine}>
        {[40, 75, 110, 300, 330, 362, 520, 560, 820, 850, 885, 1130, 1165, 1200, 1360, 1395].map((x, i) => {
          const h = 34 + ((i * 11) % 22);
          const yb = 488 + ((i * 7) % 12);
          return <path key={x} d={`M${x} ${yb - h} L${x - h * 0.32} ${yb} L${x + h * 0.32} ${yb}Z`} />;
        })}
      </g>
      </g>
      {/* snow slope and track */}
      <path d="M0 535 C 260 500, 420 552, 700 520 S 1150 490, 1440 528 L1440 600 L0 600Z" fill="url(#snow)" />
      <path id="hero-track" d={track} fill="none" stroke="#b7c7ea" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
      <g>
        {animate && <animateMotion dur="16s" repeatCount="indefinite" rotate="auto" path={track} />}
        <g transform="translate(-14 -30)" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" fill="none">
          <circle cx="19" cy="4" r="3.6" fill="#0f172a" stroke="none" />
          <path d="M18 9 L13 19" stroke="#dc2626" strokeWidth="4.5" />
          <path d="M13 19 L19 25 L17 31 M13 19 L7 26 L3 31" />
          <path d="M16 12 L24 18 M16 12 L9 15" strokeWidth="2.4" />
          <path d="M24 18 L30 31 M9 15 L4 30" stroke="#334155" strokeWidth="1.6" />
          <path d="M-2 32 L24 32" stroke="#1d4ed8" strokeWidth="2.6" />
        </g>
      </g>
    </svg>
  );
}

function ThemeToggle({ theme, onToggle }: { theme: Theme; onToggle: () => void }) {
  const night = theme === "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={night ? "Switch to day mode" : "Switch to night mode"}
      title={night ? "Day mode" : "Night mode"}
      className="glass group relative grid h-9 w-9 place-items-center rounded-full text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
    >
      <SunIcon className={`absolute h-[18px] w-[18px] text-amber-200 transition-all duration-500 ${night ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`} />
      <MoonIcon className={`absolute h-[18px] w-[18px] text-sky-100 transition-all duration-500 ${night ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`} />
    </button>
  );
}

interface HeroProps {
  status: ServiceStatus;
  mock: boolean;
  theme: Theme;
  onToggleTheme: () => void;
}

export default function Hero({ status, mock, theme, onToggleTheme }: HeroProps) {
  const day = theme === "light";
  const reduce = usePrefersReducedMotion();
  const [quote, setQuote] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setQuote((q) => (q + 1) % QUOTES.length), 5500);
    return () => window.clearInterval(id);
  }, [reduce]);

  return (
    <header className="relative isolate overflow-hidden bg-[#0a1533]">
      <Scene animate={!reduce} day={day} />
      {!reduce && <Snow count={46} />}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-[#f3f6f9] transition-colors duration-500 dark:to-[#070d1a]" aria-hidden="true" />
      <div className={`absolute inset-x-0 top-0 h-3/4 bg-gradient-to-b to-transparent transition-colors duration-700 lg:hidden ${day ? "from-[#123c8c]/60" : "from-[#0a1533]/75"}`} aria-hidden="true" />
      <div className={`absolute inset-y-0 left-0 hidden w-3/5 bg-gradient-to-r to-transparent lg:block ${day ? "from-[#123c8c]/70 via-[#123c8c]/30" : "from-[#0a1533]/80 via-[#0a1533]/45"}`} aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-5 pb-52 pt-6 sm:px-8 sm:pb-60 lg:pb-64">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-blue-700 shadow-lg shadow-blue-900/40">
              <MountainIcon className="h-5 w-5" />
            </span>
            <span className="font-display text-base font-semibold tracking-wide text-white">XC Race Time</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusPill status={status} mock={mock} />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>

        <div className="mt-10 max-w-3xl sm:mt-14">
          <p className="rise text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">Boulder Mountain Tour · Predict your race</p>
          <h1 className="rise mt-3 font-display text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl" style={{ animationDelay: "80ms" }}>
            How fast will <span className="bg-gradient-to-r from-sky-300 via-white to-amber-200 bg-clip-text text-transparent">you</span> ski the
            32{"\u00a0"}km?
          </h1>
          <p className="rise mt-5 max-w-2xl text-base leading-relaxed text-blue-100 sm:text-lg" style={{ animationDelay: "160ms" }}>
            Tell us about yourself, your racing and your training. Our hybrid machine-learning model estimates your
            finishing time, shows how certain it is, and explains what drives it.
          </p>

          <ul className="mt-7 flex flex-wrap gap-2.5">
            {STATS.map((s, i) => (
              <li key={s.label} className="glass rise relative cursor-default rounded-2xl px-4 py-2.5 transition-[scale,background-color] duration-200 ease-out hover:z-10 hover:scale-115 hover:bg-white/25 motion-reduce:hover:scale-100" style={{ animationDelay: `${240 + i * 70}ms` }}>
                <span className="block font-display text-lg font-bold leading-none text-white">{s.value}</span>
                <span className="mt-1 block text-[11px] font-medium uppercase tracking-wide text-blue-100/90">{s.label}</span>
              </li>
            ))}
          </ul>

          <div className="glass rise mt-6 inline-flex max-w-full items-center gap-3 rounded-full py-2 pl-2 pr-5" style={{ animationDelay: "520ms" }}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-300 text-amber-900">
              <QuoteIcon className="h-4 w-4" />
            </span>
            <span key={quote} className="ticker-in truncate text-sm font-medium italic text-white">
              {QUOTES[quote]}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
