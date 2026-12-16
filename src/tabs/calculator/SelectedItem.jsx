import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import LevelSelect from "../../components/LevelSelect.jsx";

// The chosen item with its level range.
export default function SelectedItem({ item: it, result: r, noRange }) {
  const sel = useApp(s => s.settings.sel);
  const { update } = useApp.getState();
  const levels = Array.from({ length: it.mx + 1 }, (_, k) => "+" + k);
  const meta = [it.cat, it.noScroll ? "All classes" : it.cls, it.lv ? "Level " + it.lv : "", "Upgrades to +" + it.mx, it.evo ? "Evolves into " + it.evo : it.noScroll ? "" : "No evolution", it.prev ? "Evolved from " + it.prev.n : ""].filter(Boolean);
  const status = noRange ? "Pick a target level higher than the current level."
    : r.evoOn ? `Counting +${r.frm} to +${r.mx}, then the evolution into ${it.evo}.`
    : `Counting +${r.frm} to +${r.eff}.`;

  return (
    <section className="card pad" aria-label="Selected item">
      <div className="hero">
        <span id="sel-icon"><Icon name={it.n} size={72} /></span>
        <div>
          <h2 id="sel-name">{it.n}</h2>
          <div className="meta" id="sel-meta">{meta.map(t => <span key={t}>{t}</span>)}</div>
        </div>
        <div className="ctl">
          <label htmlFor="lv-from">Current level<LevelSelect className={undefined} id="lv-from" labels={levels} value={Math.min(sel.frm, it.mx)} onChange={v => update(s => { s.sel.frm = v; })} /></label>
          <label htmlFor="lv-to">Target level<LevelSelect className={undefined} id="lv-to" labels={levels} value={Math.min(sel.to, it.mx)} disabled={r.evoOn} onChange={v => update(s => { s.sel.to = v; })} /></label>
          <label className="chk" htmlFor="evo-on">
            <input type="checkbox" id="evo-on" checked={!!sel.evo} disabled={!it.ev} onChange={e => update(s => { s.sel.evo = e.target.checked; })} />{" "}
            <span id="evo-label">{it.ev ? `Also evolve into ${it.evo}` : "This item has no evolution"}</span>
          </label>
        </div>
      </div>
      <div className={"status" + (noRange ? " bad" : "")} id="status">{status}</div>
    </section>
  );
}
