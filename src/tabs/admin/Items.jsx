// Admin: every item's details and upgrade steps (Yang fee, Gaya, success chance and materials per step).
import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import { priceOf } from "../../lib/bills.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT, useName } from "../../i18n/index.jsx";
import { NumField, TextField, Row, Ingredients, Revert } from "./fields.jsx";
import ItemList from "./ItemList.jsx";

// The cost of one try of a step: its fee, its Gaya and its materials.
const tryCost = (st, px) => (st.yang || 0) + (st.gaya || 0) * px("Gaya") + (st.mats || []).reduce((s, [m, q]) => s + q * px(m), 0);

function Step({ label, st, was, onChange, px, idBase, onRemove }) {
  const t = useT();
  const set = (k, v) => onChange({ ...st, [k]: v });
  return (
    <tr className={was && JSON.stringify(was) !== JSON.stringify(st) ? "adm-changed-row" : ""}>
      <th scope="row">{label}</th>
      <td><NumField id={idBase + "-y"} label={t("adm.stepYang")} kind="yang" value={st.yang} was={was && was.yang} onChange={v => set("yang", v)} /></td>
      <td><NumField id={idBase + "-g"} label={t("adm.stepGaya")} kind="int" value={st.gaya} was={was && was.gaya} onChange={v => set("gaya", v)} /></td>
      <td><NumField id={idBase + "-p"} label={t("adm.stepChance")} kind="pct" max={1} value={st.p} was={was && was.p} onChange={v => set("p", v)} /></td>
      <td><Ingredients compact idBase={idBase + "-m"} items={st.mats || []} was={was && was.mats} onChange={v => set("mats", v)} /></td>
      <td className="num"><Yang n={tryCost(st, px)} /></td>
      <td>{onRemove && <button type="button" className="adm-del" title={t("adm.removeStep")} aria-label={t("adm.removeStep")} onClick={onRemove}>×</button>}</td>
    </tr>
  );
}

export default function AdminItems() {
  const t = useT();
  const n = useName();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const settings = useApp(s => s.settings);
  const { editItem, revert } = useAdmin.getState();
  const getItem = current(draft, published, "items");
  const items = published.order.map(getItem);
  const [sel, setSel] = useState(items[0] && items[0].n);
  const it = items.find(i => i.n === sel) || items[0];
  if (!it) return null;
  const P = published.items[it.n].data;
  const px = priceOf(settings);
  const cats = [...new Set(items.map(i => i.cat))], classes = [...new Set(items.map(i => i.cls).filter(Boolean))];
  const ed = fn => editItem(it.n, fn);
  const total = it.steps.reduce((s, st) => s + tryCost(st, px), 0);

  return (
    <div className="adm-split">
      <ItemList items={items} sel={it.n} onSel={setSel} badge={null} changed={name => !!draft.items[name]} />
      <section className="adm-card">
        <header>
          <Icon name={it.n} size={36} /><h3>{n(it.n)}</h3>
          {draft.items[it.n] && <button type="button" className="adm-add" onClick={() => revert("items", it.n)}>↺ {t("adm.revertItem")}</button>}
        </header>
        <div className="adm-grid2">
          <Row label={t("adm.itemId")}><NumField id="adm-it-id" kind="int" value={it.id || 0} was={P.id || 0} onChange={v => ed(x => { x.id = v; })} /></Row>
          <Row label={t("adm.itemLv")}><NumField id="adm-it-lv" kind="int" value={it.lv || 0} was={P.lv || 0} onChange={v => ed(x => { x.lv = v; })} /></Row>
          <Row label={t("adm.itemCat")}><TextField id="adm-it-cat" list="adm-cats" value={it.cat || ""} was={P.cat || ""} onChange={v => ed(x => { x.cat = v; })} /></Row>
          <Row label={t("adm.itemCls")}><TextField id="adm-it-cls" list="adm-classes" value={it.cls || ""} was={P.cls || ""} onChange={v => ed(x => { x.cls = v; })} /></Row>
          <Row label={t("adm.itemEvo")} hint={t("adm.itemEvoHint")}>
            <TextField id="adm-it-evo" list="adm-items" value={it.evo || ""} was={P.evo || ""} onChange={v => ed(x => { x.evo = v.trim() || null; })} />
          </Row>
        </div>
        <datalist id="adm-cats">{cats.map(c => <option key={c} value={c} />)}</datalist>
        <datalist id="adm-classes">{classes.map(c => <option key={c} value={c} />)}</datalist>
        <datalist id="adm-items">{items.map(i => <option key={i.n} value={i.n} />)}</datalist>

        <h4>{t("adm.steps")} <span className="mute">({t("adm.stepsTotal")} <Yang n={total} />)</span></h4>
        <div className="scrollx">
          <table className="adm-steps">
            <thead><tr><th></th><th>{t("adm.stepYang")}</th><th>{t("adm.stepGaya")}</th><th>{t("adm.stepChance")}</th><th>{t("adm.stepMats")}</th><th className="num">{t("adm.stepTry")}</th><th></th></tr></thead>
            <tbody>
              {it.steps.map((st, i) => (
                <Step key={i} idBase={"adm-st-" + i} label={`+${i} → +${i + 1}`} st={st} was={P.steps[i]} px={px}
                  onChange={v => ed(x => { x.steps[i] = v; })}
                  onRemove={i === it.steps.length - 1 && it.steps.length > 1 ? () => ed(x => { x.steps.pop(); }) : null} />
              ))}
              {it.ev && <Step idBase="adm-st-ev" label={t("adm.evoStep")} st={it.ev} was={P.ev || undefined} px={px} onChange={v => ed(x => { x.ev = v; })} onRemove={() => ed(x => { x.ev = null; })} />}
            </tbody>
          </table>
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-add" onClick={() => ed(x => { const last = x.steps[x.steps.length - 1]; x.steps.push(last ? JSON.parse(JSON.stringify(last)) : { yang: 0, gaya: 0, p: 1, mats: [] }); })}>+ {t("adm.addStep")}</button>
          {!it.ev && <button type="button" className="adm-add" onClick={() => ed(x => { x.ev = { yang: 0, gaya: 0, p: 1, mats: [] }; })}>+ {t("adm.addEvo")}</button>}
          <Revert value={it} was={P} onRevert={() => revert("items", it.n)} />
        </div>
        <p className="mute adm-foot">{t("adm.itemsHelp")}</p>
      </section>
    </div>
  );
}
