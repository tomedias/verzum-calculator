import { short } from "../../lib/format.js";
import { bundleRuns } from "../../lib/damage/rank.js";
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
    if (st.system === "passive") a.lv = PASSIVE_LEVELS[a.lv];
    if (st.system === "guild") a.sec = t("dmg.sec." + a.sec).toLowerCase();
    return t(st.label, a);
  };
}

const pctText = v => String(Math.round(v * 100) / 100);

// One of the four sections: what to do next and the rest, from rankSection's result (lib/damage/rank.js).
export default function SectionCard({ section, r }) {
  const t = useT();
  const label = useStepLabel();
  const gateText = g => t("dmg.gate." + g.kind, { need: g.need });
  const extraText = e => {
    const parts = [];
    if (e.bundle.length > 1) {
      // "Brave warrior 2 → M1", "Mount level 11": each run of levels once, the step itself left out
      const lvText = st => (st.system === "passive" ? PASSIVE_LEVELS[st.labelArgs.lv] : st.labelArgs.lv);
      const runs = bundleRuns(e.bundle.slice(1)).reverse();
      parts.push(t("dmg.with", { list: runs.map(r => (r.count > 1 ? label(r.from) + " → " + lvText(r.to) : label(r.from))).join(", ") }));
    }
    if (e.waitsOn && e.waitsOn.length) parts.push(t("dmg.needs", { list: [...new Set(e.waitsOn.map(gateText))].join(", ") }));
    if (e.step.note) parts.push(t("dmg.kills", e.step.note));
    return parts.join(" · ");
  };
  const entry = (e, cls) => (
    <li key={e.step.id} className={cls}>
      <span className="dmg-what"><b>{label(e.step)}</b> <span className="dmg-gain">{t("dmg.gain", { pct: pctText(e.gain) })}</span>
        {extraText(e) && <span className="sub dmg-extra">{extraText(e)}</span>}</span>
      <span className="dmg-cost"><Yang n={e.cost} /><span className="sub">{t("dmg.perPct", { cost: short(e.perPct) })}</span></span>
    </li>
  );
  const [next, ...rest] = r.ranked;
  const empty = !next && !r.free.length && !r.blocked.length && !r.later.length && !r.temporary.length;

  return (
    <section className="card dmg-sec" aria-label={t("dmg.sec." + section)}>
      <h2>{t("dmg.sec." + section)}</h2>
      <div className="pad">
        {next && <><h3 className="dmg-next">{t("dmg.next")}</h3><ul className="dmg-list">{entry(next, "dmg-top")}</ul></>}
        {rest.length > 0 && <><h3>{t("dmg.then")}</h3><ul className="dmg-list">{rest.slice(0, SHOWN - 1).map(e => entry(e))}</ul></>}
        {r.free.length > 0 && <>
          <h3>{t("dmg.free")}</h3>
          <ul className="dmg-list">{r.free.map(st => {
            const waits = st.gates.filter(g => !(g.need === true ? g.have === true : g.have >= g.need));
            return <li key={st.id}><span className="dmg-what"><b>{label(st)}</b> <span className="dmg-gain">{t("dmg.gain", { pct: pctText(st.gain[section]) })}</span>{waits.length > 0 && <span className="sub dmg-extra">{t("dmg.needs", { list: waits.map(gateText).join(", ") })}</span>}</span></li>;
          })}</ul>
        </>}
        {r.blocked.length > 0 && <><h3>{t("dmg.blocked")}</h3><ul className="dmg-list dmg-dim">{r.blocked.slice(0, SHOWN).map(e => entry(e))}</ul></>}
        {r.later.length > 0 && <><h3>{t("dmg.later")}</h3><ul className="dmg-list dmg-dim">{r.later.slice(0, SHOWN).map(e => entry(e))}</ul></>}
        {r.temporary.length > 0 && <>
          <h3>{t("dmg.temporary")}</h3>
          <ul className="dmg-list">{r.temporary.map(x => (
            <li key={x.step.id}><span className="dmg-what"><b>{label(x.step)}</b> <span className="dmg-gain">{t("dmg.gain", { pct: pctText(x.step.gain[section]) })}</span></span>
              <span className="dmg-cost"><Yang n={x.cost} /><span className="sub">{x.perPctHour === null ? t("dmg.perPct", { cost: short(x.perPct) }) : t("dmg.perHour", { cost: short(x.perPctHour) })}</span></span></li>
          ))}</ul>
        </>}
        {empty && <p className="mute">{t("dmg.nothing")}</p>}
      </div>
    </section>
  );
}
