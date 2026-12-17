import { useApp } from "../store/useApp.js";
import { bonusOf } from "../lib/logic.js";
import CommitInput from "./CommitInput.jsx";
import { useT } from "../i18n/index.jsx";

// Upgrade event and guild bonus: each one a switch and the extra chance in percent, added to every step.
// Shown on the Calculator and Bad luck tabs; the values are remembered in this browser.
export default function ChanceBonus() {
  const t = useT();
  const boost = useApp(s => s.settings.boost);
  const { update } = useApp.getState();
  const total = Math.round(bonusOf(boost) * 1000) / 10;

  const row = (k, label) => {
    const [on, pct] = boost[k];
    return (
      <div className="bonus-row" key={k}>
        <label className="chk">
          <input type="checkbox" checked={on} onChange={e => update(s => { s.boost[k][0] = e.target.checked; })} />
          {label}
        </label>
        <span className="bonus-pct">
          +<CommitInput
            type="number" inputMode="decimal" min="0" max="100" step="any"
            aria-label={t("bonus.pctOf", { what: label })}
            value={pct}
            onCommit={v => {
              const n = Number(String(v).replace(",", "."));
              if (!Number.isFinite(n)) return;
              update(s => { s.boost[k][1] = Math.min(Math.max(n, 0), 100); if (n > 0) s.boost[k][0] = true; });
            }}
          />%
        </span>
      </div>
    );
  };

  return (
    <div className="bonus" role="group" aria-label={t("bonus.title")}>
      <span className="bonus-title">{t("bonus.title")}</span>
      {row("event", t("bonus.event"))}
      {row("guild", t("bonus.guild"))}
      {total > 0 && <span className="bonus-note">{t("bonus.active", { pct: total, ex: Math.min(100, Math.round((40 + total) * 10) / 10) })}</span>}
    </div>
  );
}
