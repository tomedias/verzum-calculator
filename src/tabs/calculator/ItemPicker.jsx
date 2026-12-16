import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";

const CLASSES = ["Warrior", "Ninja", "Sura", "Shaman"];

function FilterChips({ id, label, options, value, onPick }) {
  return (
    <div className="chips" id={id} role="group" aria-label={label}>
      {["", ...options].map(v => (
        <button key={v} type="button" className="chip" aria-pressed={value === v} onClick={() => onPick(v)}>{v || "All"}</button>
      ))}
    </div>
  );
}

// The searchable item list on the left.
export default function ItemPicker() {
  const { items, cats } = useApp(s => s.data);
  const filt = useApp(s => s.settings.filt);
  const selected = useApp(s => s.settings.sel.item);
  const { update, selectItem } = useApp.getState();

  const q = filt.q.trim().toLowerCase();
  const rows = items.filter(i => (!filt.cat || i.cat === filt.cat) && (!filt.cls || i.cls.includes(filt.cls)) && (!q || i.n.toLowerCase().includes(q)));

  return (
    <aside className="card picker" aria-label="Items">
      <div className="pad">
        <label className="mute" htmlFor="item-search" style={{ fontSize: 14 }}>Find an item</label>
        <input type="search" id="item-search" placeholder="Name, e.g. dragon bow" autoComplete="off" value={filt.q} onChange={e => update(s => { s.filt.q = e.target.value; })} />
        <FilterChips id="cat-chips" label="Category" options={cats} value={filt.cat} onPick={v => update(s => { s.filt.cat = v; })} />
        <FilterChips id="cls-chips" label="Class" options={CLASSES} value={filt.cls} onPick={v => update(s => { s.filt.cls = v; })} />
      </div>
      <div className="ilist" id="item-list">
        {rows.length ? rows.map(i => (
          <button key={i.n} type="button" className="irow" aria-current={i.n === selected} onClick={() => selectItem(i.n)}>
            <Icon name={i.n} size={32} />
            <span>
              <b>{i.n}</b>
              <small>{i.noScroll ? "Tools, all classes" : i.cat + ", " + i.cls}{i.lv ? ", level " + i.lv : ""}</small>
            </span>
          </button>
        )) : <p className="pad mute">No item matches. Clear the search or the filters.</p>}
      </div>
    </aside>
  );
}
