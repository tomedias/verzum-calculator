import { useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { computeChain, evoChain, haveCover, bonusOf, nobleRamp } from "../../lib/logic.js";
import { effectivePity, parsePity } from "../../lib/pity.js";
import ItemPicker from "./ItemPicker.jsx";
import SelectedItem from "./SelectedItem.jsx";
import Totals from "./Totals.jsx";
import PlanTable from "./PlanTable.jsx";
import { MaterialsTable, ScrollsTable, CostBreakdown } from "./Summary.jsx";
import BudgetReach from "./BudgetReach.jsx";
import { useT, Rich } from "../../i18n/index.jsx";

const NONE = {};

export default function Calculator() {
  const t = useT();
  const s = useApp(st => st.settings);
  const data = useApp(st => st.data);
  const item = data.byName[s.sel.item];

  // "Fails until guaranteed": the numbers come from the shared database. A number typed here is kept for the
  // open item only: it is gone on another item, on another tab (this component is removed) and on reload.
  // values: { item name: { level: n } }, for the open item and the items it evolves into.
  const [temp, setTemp] = useState({ item: item.n, values: NONE });
  if (temp.item !== item.n) setTemp({ item: item.n, values: NONE });
  const typed = temp.item === item.n ? temp.values : NONE;
  const chain = useMemo(() => evoChain(item, data.byName), [item, data.byName]);
  const onPity = (name, level, text) => {
    const n = parsePity(text);
    if (n === null) return;
    setTemp({ item: item.n, values: { ...typed, [name]: { ...(typed[name] || NONE), [level]: n } } });
  };

  // All the maths happens here; the components below only show the result.
  // whole: the same, from the current level to the last level of the last item in the chain (for BudgetReach)
  const [result, whole] = useMemo(() => {
    const planFor = it => ({
      picks: (s.plans[it.n] && s.plans[it.n].picks) || NONE,
      pity: effectivePity(data.pity[it.n], typed[it.n] || NONE),
    });
    const cfg = { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own, bonus: bonusOf(s.boost) };
    const end = { item: s.sel.item, frm: s.sel.frm, to: chain[chain.length - 1].mx, evo: chain.length - 1 };
    return [computeChain(chain, data.allm, cfg, s.sel, planFor), computeChain(chain, data.allm, cfg, end, planFor)];
  }, [chain, data.allm, data.pity, s.prices, s.gaya, s.recipes, s.rules, s.thr, s.own, s.sel, s.plans, s.boost, typed]);
  const noRange = result.noRange;
  const cover = useMemo(() => haveCover(result.need, data.allm, s.prices, s.have), [result, data.allm, s.prices, s.have]);

  return (
    <div className="calc">
      <ItemPicker />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 16, minWidth: 0 }}>
        <SelectedItem item={item} chain={chain} result={result} noRange={noRange} />
        <Totals totals={result.totals} cover={cover} noRange={noRange} />

        <section className="card" aria-label={t("calc.plan")}>
          <h2>{t("calc.plan")}</h2>
          <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "95ch" }}>
            <Rich text={t("calc.planHelp")} /> {nobleRamp(s.rules) > 0 && t("calc.nobleRamp", { pct: Math.round(nobleRamp(s.rules) * 1000) / 10 }) + " "}{t("calc.dropCount", { pct: Math.round(nobleRamp(s.rules) * 1000) / 10 }) + " "}{t("calc.pityVisitor")}
          </p>
          <div className="scrollx"><PlanTable result={result} onPity={onPity} /></div>
        </section>

        <div className="two">
          <section className="card" aria-label={t("calc.materials")}>
            <h2>{t("calc.materials")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>{t("calc.materialsHelp")}</p>
            <div className="scrollx"><MaterialsTable result={result} /></div>
          </section>
          <section className="card" aria-label={t("calc.scrollsInPlan")}>
            <h2>{t("calc.scrollsInPlan")}</h2>
            <div className="scrollx" style={{ marginTop: 8 }}><ScrollsTable result={result} /></div>
            <h2 style={{ fontSize: 20, padding: "14px 14px 0" }}>{t("calc.breakdown")}</h2>
            <div className="scrollx" style={{ marginTop: 8 }}><CostBreakdown totals={result.totals} cover={cover} /></div>
          </section>
        </div>
        <BudgetReach whole={whole} />
      </div>
    </div>
  );
}
