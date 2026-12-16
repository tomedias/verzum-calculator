import { useApp } from "../store/useApp.js";
import { priceOf, bill, lineCost } from "../lib/bills.js";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import LevelSelect from "../components/LevelSelect.jsx";
import { useT, useName } from "../i18n/index.jsx";

const MAX_LEVEL = 30;

export default function Mount() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const M = useApp(s => s.data.extra.mount);
  const { update } = useApp.getState();
  const E = settings.ext.mount, px = priceOf(settings);
  const lines = [];   // everything selected, collected while the tables are drawn; the bill adds it up

  // Levelling: M.levels[k] is the medal cost of going from level k+1 to k+2.
  const from = Math.min(Math.max(E.lv[0], 1), MAX_LEVEL), to = Math.min(Math.max(E.lv[1], 1), MAX_LEVEL);
  const medalLines = to > from ? M.levels.slice(from - 1, to - 1).map(item => ({ yang: 0, items: [item] })) : [];
  lines.push(...medalLines);
  const medals = bill(medalLines, px);
  const LEVELS = [""].concat(Array.from({ length: MAX_LEVEL }, (_, k) => String(k + 1)));   // index = level; 0 is not offered
  const levelSelect = (i, label) => (
    <select className="sel" id={"mount-lv-" + i} value={i ? to : from} aria-label={label} onChange={ev => update(s => { s.ext.mount.lv[i] = +ev.target.value; })}>
      {LEVELS.slice(1).map(l => <option key={l} value={l}>{l}</option>)}
    </select>
  );

  const evoRows = M.evo.map((e, i) => {
    if (E.evo[i]) lines.push(e);
    const name = t("mount.evoAt", { n: i + 1, lv: e.level });
    return (
      <tr key={i} className={E.evo[i] ? "" : "row-off"}>
        <td><input type="checkbox" id={"mount-evo-" + i} checked={!!E.evo[i]} aria-label={t("pet.ariaEvo", { name })} onChange={ev => update(s => { s.ext.mount.evo[i] = ev.target.checked; })} /></td>
        <td style={{ whiteSpace: "nowrap" }}><b>{name}</b></td>
        <td><Chips items={e.items} /></td>
        <td className="num"><Yang n={e.yang} /></td>
        <td className="num"><Yang n={lineCost(e, px)} /></td>
      </tr>
    );
  });

  const SKILL_LEVELS = [t("pet.locked"), "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
  const skillRows = M.skills.map((sk, i) => {
    const f = Math.min(E.skills[i][0], 10), goal = Math.min(E.skills[i][1], 10), part = goal > f ? sk.levels.slice(f, goal) : [];
    lines.push(...part);
    const b = bill(part, px);
    return (
      <tr key={i} className={part.length ? "" : "row-off"}>
        <td>
          <b>{n(sk.name)}</b>
          <span className="sub" style={{ whiteSpace: "normal" }}>{n(sk.bonus)}{goal > 0 ? t("pet.atLevel", { value: sk.levels[goal - 1].value, lv: goal }) : ""}. {t("mount.unlocks", { lv: sk.unlock })}</span>
        </td>
        <td><LevelSelect id={`mount-sk-${i}-0`} labels={SKILL_LEVELS} value={f} aria-label={t("pet.levelNow", { name: n(sk.name) })} onChange={v => update(s => { s.ext.mount.skills[i][0] = v; })} /></td>
        <td><LevelSelect id={`mount-sk-${i}-1`} labels={SKILL_LEVELS} value={goal} aria-label={t("pet.levelTarget", { name: n(sk.name) })} onChange={v => update(s => { s.ext.mount.skills[i][1] = v; })} /></td>
        <td>{part.length ? <Chips items={Object.entries(b.need)} /> : <span className="mute">{goal <= f && goal > 0 ? t("pet.targetAbove") : t("pet.nothing")}</span>}</td>
        <td className="num"><Yang n={b.yang} /></td>
        <td className="num"><Yang n={b.total} /></td>
      </tr>
    );
  });

  // Skins bought with items and Yang can be ticked; the rest only say where they come from.
  const skinRows = M.skins.map((sk, i) => {
    const priced = !!sk.items, on = priced && !!E.skins[i];
    if (on) lines.push(sk);
    return (
      <tr key={i} className={on ? "" : "row-off"}>
        <td>{priced && <input type="checkbox" id={"mount-skin-" + i} checked={on} aria-label={t("pet.ariaSkin", { name: sk.name })} onChange={ev => update(s => { s.ext.mount.skins[i] = ev.target.checked; })} />}</td>
        <td><b>{sk.name}</b></td>
        <td>{priced ? <Chips items={sk.items} /> : <span className="mute">{t("mount.how." + sk.how.type, { dc: sk.how.dc, chest: n(sk.how.chest) })}</span>}</td>
        <td className="num">{priced ? <Yang n={sk.yang} /> : ""}</td>
        <td className="num">{priced ? <Yang n={lineCost(sk, px)} /> : ""}</td>
      </tr>
    );
  });

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("mount.title")}</h2>
      <p className="intro mute">{t("mount.intro")}</p>
      <div className="sys">
        <div className="stack">
          <section className="card">
            <h2>{t("mount.levelling")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" }}>{t("mount.levelHelp")}</p>
            <div className="scrollx">
              <table id="mount-level">
                <thead><tr><th></th><th>{t("common.now")}</th><th>{t("common.target")}</th><th>{t("mount.medals")}</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>
                  <tr className={medalLines.length ? "" : "row-off"}>
                    <td><b>{t("mount.level")}</b></td>
                    <td>{levelSelect(0, t("mount.levelNow"))}</td>
                    <td>{levelSelect(1, t("mount.levelTarget"))}</td>
                    <td>{medalLines.length ? <Chips items={Object.entries(medals.need)} /> : <span className="mute">{to < from ? t("pet.targetAbove") : t("pet.nothing")}</span>}</td>
                    <td className="num"><Yang n={medals.total} /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("pet.evolutions")}</h2>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table id="mount-evo">
                <thead><tr><th>{t("common.include")}</th><th>{t("pet.evolution")}</th><th>{t("common.items")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{evoRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("pet.skills")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>{t("mount.skillsHelp")}</p>
            <div className="scrollx">
              <table id="mount-skills">
                <thead><tr><th>{t("common.skill")}</th><th>{t("common.now")}</th><th>{t("common.target")}</th><th>{t("pet.itemsRange")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{skillRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("pet.skins")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" }}>{t("mount.skinsHelp")}</p>
            <div className="scrollx">
              <table id="mount-skins">
                <thead><tr><th>{t("common.include")}</th><th>{t("pet.skin")}</th><th>{t("mount.howToGet")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{skinRows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label={t("mount.billAria")}>
          <Bill id="mount-bill" bill={bill(lines, px)} px={px} empty={t("mount.empty")} />
        </aside>
      </div>
    </>
  );
}
