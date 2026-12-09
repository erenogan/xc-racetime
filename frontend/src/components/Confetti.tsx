import { useMemo } from "react";

const COLORS = ["#60a5fa", "#fbbf24", "#34d399", "#f472b6", "#a78bfa", "#ffffff", "#f87171"];

/** A short burst of confetti; re-mount it (new key) to play again. Hidden from assistive technology. */
export default function Confetti({ pieces = 42 }: { pieces?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => ({
        left: `${(i * 23 + 7) % 100}%`,
        color: COLORS[i % COLORS.length],
        delay: (i % 9) * 0.05,
        dx: ((i % 7) - 3) * 22,
        rot: 360 + ((i * 47) % 540),
        w: 6 + (i % 3) * 2,
        h: 9 + (i % 4) * 2,
        round: i % 5 === 0,
      })),
    [pieces],
  );
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {items.map((c, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: c.left,
            width: c.w,
            height: c.round ? c.w : c.h,
            borderRadius: c.round ? 9999 : 2,
            background: c.color,
            animationDelay: `${c.delay}s`,
            ["--dx" as string]: `${c.dx}px`,
            ["--rot" as string]: `${c.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}
