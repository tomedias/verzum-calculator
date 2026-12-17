// The big price chart for one material: the shared price over the last 30 days as a step line, the lowest,
// highest and current price, and every change in a list. Pointing at a change shows who made it.
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../store/useApp.js";
import { trendSeries, trendSummary, placePoints, stepPath, niceTicks } from "../lib/history.js";
import { short, full } from "../lib/format.js";
import { useT, useName } from "../i18n/index.jsx";
import Icon from "./Icon.jsx";
import { useHistoryOf, changeLook, pctText } from "./Sparkline.jsx";

const W = 560, H = 220, L = 52, R = 12, T = 12, B = 26;   // chart size and the room kept for the labels

export default function PriceChart({ name, onClose }) {
  const t = useT();
  const n = useName();
  const lang = useApp(s => s.lang);
  const list = useHistoryOf(name);
  const [active, setActive] = useState(null);
  const now = useMemo(() => Date.now(), []);
  useEffect(() => {
    const key = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  const locale = lang === "pt" ? "pt-PT" : "en-GB";
  const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const when = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const points = trendSeries(list || [], now);
  const sum = trendSummary(points);
  const ticks = sum ? niceTicks(sum.low, sum.high, 4) : [];
  const lo = sum ? Math.min(sum.low, ticks[0] ?? sum.low) : 0;
  const hi = sum ? Math.max(sum.high, ticks[ticks.length - 1] ?? sum.high) : 0;
  // placed in the inner box, then moved right and down past the labels
  const placed = placePoints(points, W - L - R, H - T - B, 0, lo, hi).map(p => ({ ...p, x: p.x + L, y: p.y + T }));
  const yOf = v => (hi > lo ? T + (1 - (v - lo) / (hi - lo)) * (H - T - B) : T + (H - T - B) / 2);
  const dates = points.length ? [0, 1, 2, 3].map(i => points[0].t + (i / 3) * (now - points[0].t)) : [];
  const changes = points.filter(p => p.change).reverse();
  const look = sum ? changeLook(sum.change, t) : null;
  const shown = active ? placed.find(p => p.id === active) : null;

  return (
    <div className="adm-modal pchart-modal" role="dialog" aria-modal="true" aria-labelledby="pchart-title" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="adm-modal-box pchart">
        <header>
          <Icon name={name} size={28} />
          <h2 id="pchart-title">{t("history.title", { name: n(name) })}</h2>
          <button type="button" className="adm-x" aria-label={t("history.close")} onClick={onClose}>×</button>
        </header>
        {!sum ? <p className="mute">{t("history.none")}</p> : <>
          <div className="pchart-stats">
            <span>{t("history.low")} <b>{short(sum.low)}</b></span>
            <span>{t("history.high")} <b>{short(sum.high)}</b></span>
            <span>{t("history.now")} <b>{short(sum.last)}</b></span>
            {look.text && <span className={"pchart-change " + look.cls}>{look.text}</span>}
          </div>
          <div className="pchart-tip" aria-live="polite">
            {shown ? <>{when.format(shown.t)} · <b>{full(shown.price)} Yang</b>{shown.by && <> · {t("history.by", { name: shown.by })}</>}</> : <span className="mute">{t("history.hover")}</span>}
          </div>
          <svg className={"pchart-svg " + look.cls} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("history.title", { name: n(name) }) + ": " + look.text}>
            {ticks.map(v => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={yOf(v)} y2={yOf(v)} className="pchart-grid" />
                <text x={L - 6} y={yOf(v) + 4} textAnchor="end" className="pchart-label">{short(v)}</text>
              </g>
            ))}
            {dates.map((d, i) => (
              <text key={i} x={L + (i / 3) * (W - L - R)} y={H - 6} textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"} className="pchart-label">{day.format(d)}</text>
            ))}
            <path d={stepPath(placed)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            {placed.filter(p => p.change).map(p => (
              <circle key={p.id} cx={p.x} cy={p.y} r={active === p.id ? 6 : 4} className="pchart-dot" fill="currentColor"
                onMouseEnter={() => setActive(p.id)} onMouseLeave={() => setActive(null)} onClick={() => setActive(p.id)}>
                <title>{when.format(p.t) + " · " + full(p.price) + " Yang" + (p.by ? " · " + t("history.by", { name: p.by }) : "")}</title>
              </circle>
            ))}
          </svg>
          <h3 className="pchart-h">{t("history.changes")}</h3>
          <ul className="pchart-list">
            {changes.map(c => {
              const ch = c.old ? (c.price - c.old) / c.old : null;
              const cl = ch === null ? "flat" : ch > 0 ? "up" : ch < 0 ? "down" : "flat";
              return (
                <li key={c.id} title={c.by ? t("history.by", { name: c.by }) : undefined} className={active === c.id ? "on" : ""}
                  onMouseEnter={() => setActive(c.id)} onMouseLeave={() => setActive(null)}>
                  <span className="mute">{when.format(c.t)}</span>
                  <span>{c.old === null ? t("history.first") : short(c.old)} → <b>{short(c.price)}</b></span>
                  <span className={"pchart-change " + cl}>{ch === null ? "" : (ch > 0 ? "▲ " : ch < 0 ? "▼ " : "") + pctText(ch)}</span>
                </li>
              );
            })}
          </ul>
          <p className="mute pchart-note">{t("history.shared")}</p>
        </>}
      </div>
    </div>
  );
}
