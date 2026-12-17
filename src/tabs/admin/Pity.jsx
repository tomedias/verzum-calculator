// Admin: the "fails until guaranteed" numbers, item by item, with a way to copy one item's numbers to others.
import { useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import Icon from "../../components/Icon.jsx";
import { useT, useName } from "../../i18n/index.jsx";
import { NumField } from "./fields.jsx";
import ItemList from "./ItemList.jsx";

export default function AdminPity() {
  const t = useT();
  const n = useName();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const { setPity, setPityMany, revert } = useAdmin.getState();
  const getItem = current(draft, published, "items");
  const items = published.order.map(getItem);
  const [sel, setSel] = useState(items[0] && items[0].n);
  const [target, setTarget] = useState("cat");
  const get = current(draft, published, "pity");
  const it = items.find(i => i.n === sel) || items[0];

  const count = name => { const lv = getItem(name).steps.length; let c = 0; for (let l = 0; l < lv; l++) if (get(name, l) >= 1) c++; return c; };
  const changed = name => !!draft.pity[name];
  const levels = it ? it.steps.length : 0;

  // the items the numbers would be copied to: same max level and the same category (and class, when asked)
  const targets = useMemo(() => {
    if (!it) return [];
    return items.filter(o => o.n !== it.n && o.steps.length === it.steps.length && o.cat === it.cat && (target !== "cls" || o.cls === it.cls));
  }, [items, it, target]);
  const copy = () => {
    const entries = [];
    for (const o of targets) for (let l = 0; l < levels; l++) entries.push([o.n, l, get(it.n, l)]);
    setPityMany(entries);
  };

  return (
    <div className="adm-split">
      <ItemList items={items} sel={it && it.n} onSel={setSel} badge={name => count(name) || null} changed={changed} />
      {it && (
        <section className="adm-card">
          <header><Icon name={it.n} size={36} /><h3>{n(it.n)}</h3><span className="mute">{[it.cat, it.cls].filter(Boolean).join(", ")}</span></header>
          <p className="mute">{t("adm.pityHelp")}</p>
          <div className="adm-pity">
            {Array.from({ length: levels }, (_, l) => {
              const v = get(it.n, l), was = (published.pity[it.n] || {})[l] || 0;
              return (
                <label className={"adm-pity-step" + (v >= 1 ? " on" : "")} key={l}>
                  <span>+{l} → +{l + 1}</span>
                  <NumField id={"adm-pity-" + l} label={t("plan.ariaPity", { from: l, to: l + 1 })} kind="int" value={v} was={was} onChange={x => setPity(it.n, l, x)} />
                  <small className="mute">{v >= 1 ? t("adm.pityN", { n: v }) : t("adm.pityNone")}</small>
                </label>
              );
            })}
          </div>
          <div className="adm-actions">
            <button type="button" className="adm-add" onClick={() => setPityMany(Array.from({ length: levels }, (_, l) => [it.n, l, 0]))}>{t("adm.pityClear")}</button>
            {changed(it.n) && <button type="button" className="adm-add" onClick={() => revert("pity", it.n)}>↺ {t("adm.pityRevertItem")}</button>}
          </div>
          <div className="adm-copy">
            <b>{t("adm.copyTitle")}</b>
            <select className="fld" value={target} onChange={e => setTarget(e.target.value)} aria-label={t("adm.copyTitle")}>
              <option value="cat">{t("adm.copyCat", { cat: it.cat })}</option>
              {it.cls && <option value="cls">{t("adm.copyCls", { cat: it.cat, cls: it.cls })}</option>}
            </select>
            <button type="button" className="btn" disabled={!targets.length} onClick={copy}>{t("adm.copyGo", { count: targets.length })}</button>
            {targets.length > 0 && <small className="mute adm-copy-list">{targets.slice(0, 8).map(o => n(o.n)).join(", ")}{targets.length > 8 ? " …" : ""}</small>}
          </div>
        </section>
      )}
    </div>
  );
}
