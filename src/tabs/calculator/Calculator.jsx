import { useMemo } from "react";
import { useApp } from "../../store/useApp.js";
import { compute } from "../../lib/logic.js";
import ItemPicker from "./ItemPicker.jsx";
import SelectedItem from "./SelectedItem.jsx";
import Totals from "./Totals.jsx";
import PlanTable from "./PlanTable.jsx";
import { MaterialsTable, ScrollsTable, CostBreakdown } from "./Summary.jsx";
import { useT, Rich } from "../../i18n/index.jsx";

const NO_PLAN = { picks: {}, pity: {} };

export default function Calculator() {
  const t = useT();
  const s = useApp(st => st.settings);
  const data = useApp(st => st.data);
  const item = data.byName[s.sel.item];

  // All the maths happens here; the components below only show the result.
  const result = useMemo(
    () => compute(item, data.allm, { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own }, s.sel, s.plans[item.n] || NO_PLAN),
    [item, data.allm, s.prices, s.gaya, s.recipes, s.rules, s.thr, s.own, s.sel, s.plans]
  );
  const noRange = !result.evoOn && result.eff <= result.frm;

  return (
    <div className="calc">
      <ItemPicker />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 16, minWidth: 0 }}>
        <SelectedItem item={item} result={result} noRange={noRange} />
        <Totals totals={result.totals} noRange={noRange} />

        <section className="card" aria-label={t("calc.plan")}>
          <h2>{t("calc.plan")}</h2>
          <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "95ch" }}>
            <Rich text={t("calc.planHelp")} />
          </p>
          <div className="scrollx"><PlanTable item={item} result={result} /></div>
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
            <div className="scrollx" style={{ marginTop: 8 }}><CostBreakdown totals={result.totals} /></div>
          </section>
        </div>
      </div>
    </div>
  );
}
