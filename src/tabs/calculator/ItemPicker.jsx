import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";
import { vnumFor } from "../../lib/wikiTip.js";

const CLASSES = ["Warrior", "Ninja", "Sura", "Shaman"];

// prefix is "cat." or "cls.": the i18n keys used to show each option
function FilterChips({ id, label, options, value, onPick, prefix }) {
  const t = useT();
  return (
    <div className="chips" id={id} role="group" aria-label={label}>
      {["", ...options].map(v => (
        <button key={v} type="button" className="chip" aria-pressed={value === v} onClick={() => onPick(v)}>{v ? t(prefix + v, null, v) : t("common.all")}</button>
      ))}
    </div>
  );
}

// The searchable item list on the left.
export default function ItemPicker() {
  const t = useT();
  const { items, cats, byName, vnums } = useApp(s => s.data);
  const filt = useApp(s => s.settings.filt);
  const selected = useApp(s => s.settings.sel.item);
  const { update, selectItem } = useApp.getState();

  const n = useName();
  const classes = text => text.replace(/Warrior|Ninja|Sura|Shaman/g, c => t("cls." + c));   // "Warrior, Sura" -> translated
  const q = filt.q.trim().toLowerCase();
  const rows = items.filter(i => (!filt.cat || i.cat === filt.cat) && (!filt.cls || i.cls.includes(filt.cls)) && (!q || i.n.toLowerCase().includes(q) || n(i.n).toLowerCase().includes(q)));

  return (
    <aside className="card picker" aria-label={t("calc.items")}>
      <div className="pad">
        <label className="mute" htmlFor="item-search" style={{ fontSize: 14 }}>{t("calc.find")}</label>
        <input type="search" id="item-search" placeholder={t("calc.searchPh")} autoComplete="off" value={filt.q} onChange={e => update(s => { s.filt.q = e.target.value; })} />
        <FilterChips id="cat-chips" prefix="cat." label={t("calc.category")} options={cats} value={filt.cat} onPick={v => update(s => { s.filt.cat = v; })} />
        <FilterChips id="cls-chips" prefix="cls." label={t("calc.class")} options={CLASSES} value={filt.cls} onPick={v => update(s => { s.filt.cls = v; })} />
      </div>
      <div className="ilist" id="item-list">
        {rows.length ? rows.map(i => (
          <button key={i.n} type="button" className="irow" aria-current={i.n === selected} onClick={() => selectItem(i.n)} data-tip={vnumFor(i.n, 0, byName, vnums) || undefined}>
            <Icon name={i.n} size={32} tip={false} />
            <span>
              <b>{n(i.n)}</b>
              <small>{i.noScroll ? t("calc.toolsAll") : t("cat." + i.cat, null, i.cat) + ", " + classes(i.cls)}{i.lv ? t("calc.rowLevel", { lv: i.lv }) : ""}</small>
            </span>
          </button>
        )) : <p className="pad mute">{t("calc.noMatch")}</p>}
      </div>
    </aside>
  );
}
