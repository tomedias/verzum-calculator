import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import LevelSelect from "../../components/LevelSelect.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";

// The chosen item with its level range.
export default function SelectedItem({ item: it, result: r, noRange }) {
  const t = useT();
  const n = useName();
  const sel = useApp(s => s.settings.sel);
  const classes = it.cls.replace(/Warrior|Ninja|Sura|Shaman/g, c => t("cls." + c));
  const { update } = useApp.getState();
  const levels = Array.from({ length: it.mx + 1 }, (_, k) => "+" + k);
  const meta = [t("cat." + it.cat, null, it.cat), it.noScroll ? t("calc.allClasses") : classes, it.lv ? t("calc.metaLevel", { lv: it.lv }) : "", t("calc.upgradesTo", { mx: it.mx }), it.evo ? t("calc.evolvesInto", { name: n(it.evo) }) : it.noScroll ? "" : t("calc.noEvolution"), it.prev ? t("calc.evolvedFrom", { name: n(it.prev.n) }) : ""].filter(Boolean);
  const status = noRange ? t("calc.pickHigher")
    : r.evoOn ? t("calc.countingEvo", { from: r.frm, to: r.mx, name: n(it.evo) })
    : t("calc.counting", { from: r.frm, to: r.eff });

  return (
    <section className="card pad" aria-label={t("calc.selected")}>
      <div className="hero">
        <span id="sel-icon"><Icon name={it.n} size={72} /></span>
        <div>
          <h2 id="sel-name">{n(it.n)}</h2>
          <div className="meta" id="sel-meta">{meta.map(t => <span key={t}>{t}</span>)}</div>
        </div>
        <div className="ctl">
          <label htmlFor="lv-from">{t("calc.current")}<LevelSelect className={undefined} id="lv-from" labels={levels} value={Math.min(sel.frm, it.mx)} onChange={v => update(s => { s.sel.frm = v; })} /></label>
          <label htmlFor="lv-to">{t("calc.targetLevel")}<LevelSelect className={undefined} id="lv-to" labels={levels} value={Math.min(sel.to, it.mx)} disabled={r.evoOn} onChange={v => update(s => { s.sel.to = v; })} /></label>
          <label className="chk" htmlFor="evo-on">
            <input type="checkbox" id="evo-on" checked={!!sel.evo} disabled={!it.ev} onChange={e => update(s => { s.sel.evo = e.target.checked; })} />{" "}
            <span id="evo-label">{it.ev ? t("calc.alsoEvolve", { name: n(it.evo) }) : t("calc.noEvoItem")}</span>
          </label>
        </div>
      </div>
      <div className={"status" + (noRange ? " bad" : "")} id="status">{status}</div>
    </section>
  );
}
