export const pts = (n: number | null | undefined) =>
  n == null ? "–" : n.toLocaleString("hu-HU", { minimumFractionDigits: n % 1 ? 1 : 0, maximumFractionDigits: 1 });
export const pct = (n: number | null | undefined) =>
  n == null ? "–" : `${n.toLocaleString("hu-HU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
export const dur = (s: number | null | undefined) => {
  if (s == null) return "–";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
};
export const dt = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("hu-HU", { dateStyle: "short", timeStyle: "short" }) : "–";
