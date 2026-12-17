// Price history: turning the database's records into points and SVG paths for the trend lines (no React).
// A record is { id, name, price, old_price, changed_at, changed_by_name } from vz_price_history.
import { GAYA_ROW } from "../store/shared.js";

export const DAYS = 30;          // the database keeps 30 days, and the trend lines show all of it
const DAY = 86400000;

// Records grouped by the page's name for each price (the database's Gaya row is "Gaya" on the page),
// each list oldest first: { [name]: [{ id, t, price, old, by }] }.
export function groupRows(rows) {
  const out = {};
  for (const r of rows || []) {
    const t = r ? Date.parse(r.changed_at) : NaN;
    if (!r || !r.name || !isFinite(t)) continue;
    const name = r.name === GAYA_ROW ? "Gaya" : r.name;
    (out[name] = out[name] || []).push({
      id: r.id, t, price: +r.price || 0,
      old: r.old_price === null || r.old_price === undefined ? null : +r.old_price || 0,
      by: r.changed_by_name || "",
    });
  }
  for (const k in out) out[k].sort((a, b) => a.t - b.t || a.id - b.id);
  return out;
}

// The line for one price over the last `days` days: [{ t, price, by? }], starting at the window start with the
// price before the first change and ending at `now` with the last price. Empty when there were no changes.
export function trendSeries(list, now, days = DAYS) {
  const t0 = now - days * DAY;
  const inside = (list || []).filter(r => r.t >= t0 && r.t <= now);
  if (!inside.length) return [];
  const first = inside[0];
  const points = [{ t: t0, price: first.old === null ? first.price : first.old }];
  for (const r of inside) points.push({ t: r.t, price: r.price, old: r.old, by: r.by, id: r.id, change: true });
  points.push({ t: now, price: inside[inside.length - 1].price });
  return points;
}

// First and last price, lowest and highest, and the change from first to last as a fraction (null when the first is 0).
export function trendSummary(points) {
  if (!points || !points.length) return null;
  const prices = points.map(p => p.price);
  const first = prices[0], last = prices[prices.length - 1];
  return { first, last, low: Math.min(...prices), high: Math.max(...prices), change: first > 0 ? (last - first) / first : null };
}

// Places the points in a box of `w` × `h` pixels with `pad` pixels kept free on every side.
// Time runs left to right from the first to the last point; the price runs bottom to top from `low` to `high`
// (a flat line sits in the middle).
export function placePoints(points, w, h, pad = 2, low, high) {
  if (!points || !points.length) return [];
  const t0 = points[0].t, t1 = points[points.length - 1].t;
  const lo = low !== undefined ? low : Math.min(...points.map(p => p.price));
  const hi = high !== undefined ? high : Math.max(...points.map(p => p.price));
  const iw = Math.max(0, w - 2 * pad), ih = Math.max(0, h - 2 * pad);
  const x = t => (t1 > t0 ? pad + ((t - t0) / (t1 - t0)) * iw : pad + iw / 2);
  const y = v => (hi > lo ? pad + (1 - (v - lo) / (hi - lo)) * ih : pad + ih / 2);
  return points.map(p => ({ ...p, x: round(x(p.t)), y: round(y(p.price)) }));
}

// An SVG path through placed points as steps: a price stays flat until the moment it changes.
export function stepPath(placed) {
  if (!placed || !placed.length) return "";
  let d = "M" + placed[0].x + " " + placed[0].y;
  for (let i = 1; i < placed.length; i++) d += "H" + placed[i].x + "V" + placed[i].y;
  return d;
}

// About `count` round numbers between min and max for the big chart's price labels.
export function niceTicks(min, max, count = 4) {
  if (!isFinite(min) || !isFinite(max)) return [];
  if (max <= min) return [min];
  const raw = (max - min) / Math.max(1, count - 1);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(+v.toPrecision(12));
  return out;
}

const round = v => Math.round(v * 10) / 10;
