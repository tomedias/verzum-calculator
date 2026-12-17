import { useMemo } from "react";
import { useApp } from "../../store/useApp.js";
import { buildSteps } from "../../lib/unlucky.js";
import { reachTable, budgetReach, shownRows, quantile, BUDGET_RUNS } from "../../lib/budget.js";
import { parseNum, short, full as fullNum, pct } from "../../lib/format.js";
import Yang from "../../components/Yang.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { useT, useName } from "../../i18n/index.jsx";

// "What can my budget reach?": the user types how much Yang they have; the card says how far that gets the item,
// 9 times in 10 and about half the time, with a row per level. whole: computeChain's result from the current level
// to the very end of the evolution chain (so every level the item can get to has a row), with the plan's scrolls.
export default function BudgetReach({ whole }) {
  const t = useT();
  const n = useName();
  const budget = useApp(s => s.settings.budget);
  const rules = useApp(s => s.settings.rules);
  const { update } = useApp.getState();

  const rows = useMemo(() => (whole.noRange ? [] : reachTable(buildSteps(whole, rules))), [whole, rules]);
  const res = useMemo(() => budgetReach(rows, budget), [rows, budget]);
  if (!rows.length) return null;

  const many = whole.segs.length > 1;
  const label = r => {
    const name = n(whole.segs[r.gi].item.n);
    if (r.evo) return t("budget.evolved", { name });
    return many ? name + " +" + r.L : "+" + r.L;
  };
  const onBudget = text => {
    const v = parseNum(text);
    if (v === null) update(s => { s.budget = 0; });
    else if (isFinite(v) && v >= 0) update(s => { s.budget = v; });
  };

  const R = res.rows, first = R[0], last = R.length - 1;
  let lines = [];
  if (budget > 0) {
    if (res.even < 0) lines = [t("budget.notEven", { lv: label(first), need: short(quantile(first.sorted, 0.5)) })];
    else if (res.sure === last) lines = [t("budget.all", { lv: label(R[last]) })];
    else {
      lines.push(res.sure >= 0 ? t("budget.sure", { lv: label(R[res.sure]) }) : t("budget.notSure", { lv: label(first), need: short(first.sure) }));
      if (res.even > res.sure) lines.push(t("budget.even", { lv: label(R[res.even]) }));
    }
  }

  return (
    <section className="card budget" aria-label={t("budget.title")}>
      <h2>{t("budget.title")}</h2>
      <div className="pad budget-top">
        <label htmlFor="budget-yang">{t("budget.have")}</label>
        <CommitInput id="budget-yang" type="text" inputMode="decimal" placeholder={t("budget.ph")} value={budget > 0 ? short(budget) : ""} title={budget > 0 ? fullNum(budget) + " Yang" : undefined} onCommit={onBudget} />
        <div className="budget-lines">
          {budget > 0 ? lines.map((x, i) => <p key={i} className={i ? "budget-even" : "budget-main"}>{x}</p>) : <p className="mute">{t("budget.prompt")}</p>}
        </div>
      </div>
      <div className="scrollx">
        <table>
          <thead>
            <tr><th>{t("budget.getTo")}</th><th className="num">{t("budget.avg")}</th><th className="num">{t("budget.sureCost")}</th>{budget > 0 && <th className="num">{t("budget.chance")}</th>}</tr>
          </thead>
          <tbody>
            {shownRows(R, budget).map((r, i) => (
              <tr key={r.gi + ":" + r.L} className={i === res.sure ? "b-sure" : i === res.even ? "b-even" : ""}>
                <td>{label(r)}</td>
                <td className="num">{isFinite(r.avg) ? <Yang n={r.avg} /> : "–"}</td>
                <td className="num">{isFinite(r.sure) ? <Yang n={r.sure} /> : "–"}</td>
                {budget > 0 && <td className="num">{r.chance === 1 ? "100%" : r.chance > 0.99 ? ">99%" : r.chance < 0.01 ? "<1%" : pct(r.chance)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="pad mute budget-note">{t("budget.note", { runs: fullNum(BUDGET_RUNS) })}</p>
    </section>
  );
}
