// The small trend line under a price: the shared price over the last 30 days, and "▲ 12%" next to it.
// Clicking it opens the big chart. Nothing is shown when the price did not change in 30 days or the history
// could not be loaded.
import { useState } from "react";
import { useApp } from "../store/useApp.js";
import { groupRows, trendSeries, trendSummary, placePoints, stepPath, DAYS } from "../lib/history.js";
import { useT, useName } from "../i18n/index.jsx";
import PriceChart from "./PriceChart.jsx";
import Overlay from "./Overlay.jsx";

// The history grouped by price name, worked out once per download however many rows ask for it.
let cacheRows = null, cacheGroups = {};
export function useHistoryOf(name) {
  const rows = useApp(s => s.history.rows);
  if (rows !== cacheRows) { cacheRows = rows; cacheGroups = groupRows(rows); }
  return cacheGroups[name] || null;
}

// "12%", "0.4%": a change as a percentage without its sign.
export function pctText(change) {
  const a = Math.abs(change) * 100;
  return (a < 10 ? +a.toFixed(1) : Math.round(a)) + "%";
}
// The colour and words for a change: up is green, down is red.
export function changeLook(change, t) {
  if (change === null || change === undefined) return { cls: "flat", text: "" };
  if (Math.abs(change) < 1e-9) return { cls: "flat", text: t("history.flat", { days: DAYS }) };
  return change > 0 ? { cls: "up", text: t("history.up", { pct: pctText(change), days: DAYS }) } : { cls: "down", text: t("history.down", { pct: pctText(change), days: DAYS }) };
}

const W = 84, H = 22;

export default function Sparkline({ name }) {
  const t = useT();
  const n = useName();
  const list = useHistoryOf(name);
  const [open, setOpen] = useState(false);
  if (!list) return null;
  const points = trendSeries(list, Date.now());
  if (!points.length) return null;
  const sum = trendSummary(points);
  const look = changeLook(sum.change, t);
  const placed = placePoints(points, W, H, 3);
  const end = placed[placed.length - 1];
  return (
    <>
      <button type="button" className={"spark " + look.cls} onClick={() => setOpen(true)} aria-label={t("history.open", { name: n(name), summary: look.text })} title={t("history.openShort")}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
          <path d={stepPath(placed)} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx={end.x} cy={end.y} r="2.2" fill="currentColor" />
        </svg>
        {look.text && <span>{look.text}</span>}
      </button>
      {open && <Overlay><PriceChart name={name} onClose={() => setOpen(false)} /></Overlay>}
    </>
  );
}
