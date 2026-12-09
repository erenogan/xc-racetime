export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

export function formatMinutes(x: number): string {
  return x.toFixed(1);
}

export function formatSigned(x: number): string {
  const v = Math.abs(x).toFixed(1);
  if (x > 0) return `+${v}`;
  if (x < 0) return `−${v}`;
  return v;
}

export function formatValue(v: number | string): string {
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100);
  return v.charAt(0).toUpperCase() + v.slice(1);
}
