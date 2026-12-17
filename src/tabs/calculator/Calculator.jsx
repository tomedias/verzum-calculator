import { useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { compute, haveCover } from "../../lib/logic.js";
import { effectivePity, parsePity } from "../../lib/pity.js";
import ItemPicker from "./ItemPicker.jsx";
import SelectedItem from "./SelectedItem.jsx";
import Totals from "./Totals.jsx";
import PlanTable from "./PlanTable.jsx";
import { MaterialsTable, ScrollsTable, CostBreakdown } from "./Summary.jsx";
import { useT, Rich } from "../../i18n/index.jsx";

const NONE = {};

export default function Calculator() {
  const t = useT();
  const s = useApp(st => st.settings);
  const data = useApp(st => st.data);
  const admin = useApp(st => st.db.admin && st.db.status === "ok");
  const item = data.byName[s.sel.item];

  // "Fails until guaranteed": the numbers come from the shared database. An admin's change is kept in this
  // browser (settings.overPity) until they press "Save to database". Anyone else's change is kept here only, for the open item: it is gone on another item, on another tab
  // (this component is removed) and on reload.
  const [temp, setTemp] = useState({ item: item.n, values: NONE });
  if (temp.item !== item.n) setTemp({ item: item.n, values: NONE });
  const typed = temp.item === item.n ? temp.values : NONE;
  const unsaved = admin ? s.overPity[item.n] : typed;
  const pity = useMemo(() => effectivePity(data.pity[item.n], unsaved), [data.pity, item.n, unsaved]);
  const picks = (s.plans[item.n] && s.plans[item.n].picks) || NONE;
  const onPity = (level, text) => {
    const n = parsePity(text);
    if (n === null) return;
    if (admin) useApp.getState().savePity(item.n, level, n);
    else setTemp({ item: item.n, values: { ...typed, [level]: n } });
  };

  // All the maths happens here; the components below only show the result.
  const result = useMemo(
    () => compute(item, data.allm, { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own }, s.sel, { picks, pity }),
    [item, data.allm, s.prices, s.gaya, s.recipes, s.rules, s.thr, s.own, s.sel, picks, pity]
  );
  const noRange = !result.evoOn && result.eff <= result.frm;
  const cover = useMemo(() => haveCover(result.need, data.allm, s.prices, s.have), [result, data.allm, s.prices, s.have]);

  return (
    <div className="calc">
      <ItemPicker />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 16, minWidth: 0 }}>
        <SelectedItem item={item} result={result} noRange={noRange} />
        <Totals totals={result.totals} cover={cover} noRange={noRange} />

        <section className="card" aria-label={t("calc.plan")}>
          <h2>{t("calc.plan")}</h2>
          <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "95ch" }}>
            <Rich text={t("calc.planHelp")} /> {t(admin ? "calc.pityAdmin" : "calc.pityVisitor")}
          </p>
          <div className="scrollx"><PlanTable item={item} result={result} onPity={onPity} /></div>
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
      </div>
    </div>
  );
}
