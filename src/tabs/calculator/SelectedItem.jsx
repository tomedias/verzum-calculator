import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import LevelSelect from "../../components/LevelSelect.jsx";
import ChanceBonus from "../../components/ChanceBonus.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";

// The chosen item with its level range.
export default function SelectedItem({ item: it, chain, result: r, noRange }) {
  const t = useT();
  const n = useName();
  const sel = useApp(s => s.settings.sel);
  const classes = it.cls.replace(/Warrior|Ninja|Sura|Shaman/g, c => t("cls." + c));
  const { update } = useApp.getState();
  const levels = Array.from({ length: it.mx + 1 }, (_, k) => (chain.length > 1 ? n(it.n) + " " : "") + "+" + k);
  const meta = [t("cat." + it.cat, null, it.cat), it.noScroll ? t("calc.allClasses") : classes, it.lv ? t("calc.metaLevel", { lv: it.lv }) : "", t("calc.upgradesTo", { mx: it.mx }), it.evo ? t("calc.evolvesInto", { name: n(it.evo) }) : it.noScroll ? "" : t("calc.noEvolution"), it.prev ? t("calc.evolvedFrom", { name: n(it.prev.n) }) : ""].filter(Boolean);
  const end = chain[r.hops];
  const status = noRange ? t("calc.pickHigher")
    : r.hops ? t("calc.countingEvo", { from: r.frm, name: n(it.n), to: r.to, target: n(end.n) })
    : t("calc.counting", { from: r.frm, to: r.to });
  // The target is a level of this item or of one of the items it evolves into: the option value is "evolutions:level".
  const tgt = r.hops + ":" + r.to;
  const onTarget = v => { const [h, lv] = v.split(":").map(Number); update(s => { s.sel.evo = h; s.sel.to = lv; }); };

  return (
    <section className="card pad" aria-label={t("calc.selected")}>
      <div className="hero">
        <span id="sel-icon"><Icon name={it.n} size={72} level={Math.min(sel.frm, it.mx)} /></span>
        <div>
          <h2 id="sel-name">{n(it.n)}</h2>
          <div className="meta" id="sel-meta">{meta.map(t => <span key={t}>{t}</span>)}</div>
        </div>
        <div className="ctl">
          <label htmlFor="lv-from">{t("calc.current")}<LevelSelect className={undefined} id="lv-from" labels={levels} value={Math.min(sel.frm, it.mx)} onChange={v => update(s => { s.sel.frm = v; })} /></label>
          <label htmlFor="lv-to">{t("calc.targetLevel")}
            <select className="sel" id="lv-to" value={tgt} onChange={e => onTarget(e.target.value)}>
              {chain.length > 1 ? chain.map((c, h) => (
                <optgroup key={c.n} label={n(c.n)}>
                  {Array.from({ length: c.mx + 1 }, (_, k) => <option key={k} value={h + ":" + k}>{n(c.n)} +{k}</option>)}
                </optgroup>
              )) : levels.map((l, k) => <option key={k} value={"0:" + k}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>
      <div className={"status" + (noRange ? " bad" : "")} id="status">{status}</div>
      {!it.noScroll && <ChanceBonus />}
    </section>
  );
}
