import { short } from "../../lib/format.js";
import { bundleRuns, equipRange, levelRange, columnsFor } from "../../lib/damage/rank.js";
import { PASSIVE_LEVELS } from "../../lib/bills.js";
import Yang from "../../components/Yang.jsx";
import { useT, useName } from "../../i18n/index.jsx";

const SHOWN = 10;   // "Do this next" plus nine more

// One step's name, in the page's language.
export function useStepLabel() {
  const t = useT();
  const n = useName();
  return st => {
    const a = { ...st.labelArgs };
    if (a.name) a.name = n(a.name);
    if (a.next) a.next = n(a.next);
    if (st.system === "passive") a.lv = PASSIVE_LEVELS[a.lv];
    return t(st.label, a);
  };
}

const pctText = v => String(Math.round(v * 100) / 100);

// One column: what to do next and the rest, from rankSection's result (lib/damage/rank.js). Sorted by bonus % it is
// one of the four sections; sorted by damage, one of the two targets (Metins, bosses).
export default function SectionCard({ section, r, by = "bonus" }) {
  const t = useT();
  const label = useStepLabel();
  const n = useName();
  const byDamage = by === "damage", title = t((byDamage ? "dmg.col." : "dmg.sec.") + section);
  const gateText = g => t("dmg.gate." + g.kind, { need: g.need });
  const extraText = e => {
    const parts = [];
    const range = equipRange(e) || levelRange(e), others = range ? range.rest : e.bundle.slice(1);
    if (others.length) {
      // "Brave warrior 2 → M1", "Mount level 11": each run of levels once, the step itself left out
      const lvText = st => (st.system === "passive" ? PASSIVE_LEVELS[st.labelArgs.lv] : st.system === "equip" ? (st.labelArgs.to !== undefined ? "+" + st.labelArgs.to : label(st)) : st.labelArgs.lv);
      const runs = bundleRuns(others).reverse();
      const runText = r => (r.from.system === "equip" && r.from.labelArgs.to !== undefined
        ? t("dmg.step.equip", { name: n(r.from.labelArgs.name), from: r.from.labelArgs.from, to: r.to.labelArgs.to })
        : r.count > 1 ? label(r.from) + " → " + lvText(r.to) : label(r.from));
      parts.push(t("dmg.with", { list: runs.map(runText).join(", ") }));
    }
    if (e.waitsOn && e.waitsOn.length) parts.push(t("dmg.needs", { list: [...new Set(e.waitsOn.map(gateText))].join(", ") }));
    if (e.step.note) parts.push(t("dmg.kills", e.step.note));
    if (e.step.replaces) parts.push(t("dmg.replaces", { name: n(e.step.replaces) }));
    if (e.dmg && !byDamage) parts.push(t("dmg.dmgLine", { metins: pctText(e.dmg.metins), bosses: pctText(e.dmg.bosses) }));
    // sorted by damage the gain beside the name is this column's own: only the other target is left to say
    if (e.dmg && byDamage) for (const c of columnsFor(by).filter(x => x !== section)) parts.push(pctText(e.dmg[c]) === "0" ? t("dmg.otherNone." + c) : t("dmg.other." + c, { pct: pctText(e.dmg[c]) }));
    return parts.join(" · ");
  };
  // an equipment entry reads as its whole range ("+3 → +9"), not as its last step
  const titleOf = e => {
    const lr = levelRange(e);
    if (lr) {   // "Brave warrior M4 → G1": the step's own wording with its level replaced by the range
      const lv = x => (e.step.system === "passive" ? PASSIVE_LEVELS[x] : String(x));
      return t(e.step.label, { ...e.step.labelArgs, name: n(e.step.labelArgs.name), lv: lv(lr.from) + " → " + lv(lr.to) });
    }
    const r = equipRange(e);
    if (!r) return label(e.step);
    if (r.transmute) return r.to > 0 ? t("dmg.step.transmuteTo", { name: n(r.transmute.labelArgs.name), next: n(r.transmute.labelArgs.next), to: r.to }) : label(r.transmute);
    return t("dmg.step.equip", { name: n(r.name), from: r.from, to: r.to });
  };
  const gainText = v => t(byDamage ? "dmg.gainDmg" : "dmg.gain", { pct: pctText(v) });
  const perText = v => t(byDamage ? "dmg.perPctDmg" : "dmg.perPct", { cost: short(v) });
  const entry = (e, cls) => (
    <li key={e.step.id} className={cls}>
      <span className="dmg-what"><b>{titleOf(e)}</b> <span className="dmg-gain">{gainText(e.gain)}</span>
        {extraText(e) && <span className="sub dmg-extra">{extraText(e)}</span>}</span>
      {/* nothing to pay in Yang that the guide knows of (Skill Master: class skills): no price to show */}
      {e.cost > 0 ? <span className="dmg-cost"><Yang n={e.cost} /><span className="sub">{perText(e.perPct)}</span></span> : <span className="dmg-cost mute">–</span>}
    </li>
  );
  const [next, ...rest] = r.ranked;
  const empty = !next && !r.over.length && !r.blocked.length && !r.later.length && !r.temporary.length;

  return (
    <section className="card dmg-sec" aria-label={title}>
      <h2>{title}</h2>
      {byDamage && <p className="sub dmg-target">{t("dmg.target." + section)}</p>}
      <div className="pad">
        {next && <><h3 className="dmg-next">{t("dmg.next")}</h3><ul className="dmg-list">{entry(next, "dmg-top")}</ul></>}
        {rest.length > 0 && <><h3>{t("dmg.then")}</h3><ul className="dmg-list">{rest.slice(0, SHOWN - 1).map(e => entry(e))}</ul></>}
        {r.over.length > 0 && <><h3>{t("dmg.over")}</h3><ul className="dmg-list dmg-dim">{r.over.slice(0, 3).map(e => entry(e))}</ul></>}
        {r.blocked.length > 0 && <><h3>{t("dmg.blocked")}</h3><ul className="dmg-list dmg-dim">{r.blocked.slice(0, SHOWN).map(e => entry(e))}</ul></>}
        {r.later.length > 0 && <><h3>{t("dmg.later")}</h3><ul className="dmg-list dmg-dim">{r.later.slice(0, SHOWN).map(e => entry(e))}</ul></>}
        {r.temporary.length > 0 && <>
          <h3>{t("dmg.temporary")}</h3>
          <ul className="dmg-list">{r.temporary.map(x => (
            <li key={x.step.id}><span className="dmg-what"><b>{label(x.step)}</b> <span className="dmg-gain">{gainText(x.gain)}</span></span>
              <span className="dmg-cost"><Yang n={x.cost} /><span className="sub">{x.perPctHour === null ? perText(x.perPct) : t("dmg.perHour", { cost: short(x.perPctHour) })}</span></span></li>
          ))}</ul>
        </>}
        {empty && <p className="mute">{t("dmg.nothing")}</p>}
      </div>
    </section>
  );
}
