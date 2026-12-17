// The searchable item list on the left of the Admin tab's Items and Guarantee sections.
import { useState } from "react";
import Icon from "../../components/Icon.jsx";
import { useT, useName } from "../../i18n/index.jsx";

export default function ItemList({ items, sel, onSel, badge, changed }) {
  const t = useT();
  const n = useName();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const cats = [...new Set(items.map(i => i.cat))];
  const want = q.trim().toLowerCase();
  const shown = items.filter(i => (!cat || i.cat === cat) && (!want || i.n.toLowerCase().includes(want) || String(n(i.n)).toLowerCase().includes(want)));
  return (
    <aside className="adm-list card">
      <div className="pad">
        <input type="search" placeholder={t("adm.findItem")} aria-label={t("adm.findItem")} value={q} onChange={e => setQ(e.target.value)} />
        <div className="chips">
          <button type="button" className="chip" aria-pressed={!cat} onClick={() => setCat("")}>{t("adm.all")}</button>
          {cats.map(c => <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      <div className="ilist">
        {shown.map(i => {
          const b = badge && badge(i.n);
          return (
            <button key={i.n} type="button" className="irow" aria-current={i.n === sel} onClick={() => onSel(i.n)}>
              <Icon name={i.n} size={28} />
              <span style={{ flex: 1, minWidth: 0 }}><b>{n(i.n)}</b><small>{[i.cat, i.cls, i.lv ? "Lv. " + i.lv : ""].filter(Boolean).join(", ")}</small></span>
              {b ? <span className="adm-badge">{b}</span> : null}
              {changed && changed(i.n) && <span className="adm-dot" title={t("adm.changed")} />}
            </button>
          );
        })}
        {!shown.length && <p className="pad mute">{t("adm.noItems")}</p>}
      </div>
    </aside>
  );
}
