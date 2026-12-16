import { useApp } from "../store/useApp.js";
import { priceOf, bill, lineCost } from "../lib/bills.js";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import LevelSelect from "../components/LevelSelect.jsx";
import { useT, Rich } from "../i18n/index.jsx";
import { useName } from "../i18n/index.jsx";

export default function Pet() {
  const t = useT();
  const n = useName();
  const SKILL_LEVELS = [t("pet.locked"), "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
  const settings = useApp(s => s.settings);
  const X = useApp(s => s.data.extra);
  const { update } = useApp.getState();
  const E = settings.ext, px = priceOf(settings);
  const lines = [];   // everything ticked, collected while the tables are drawn; the bill adds it up

  const evoRows = X.evo.map((e, i) => {
    if (E.evo[i]) lines.push(e);
    return (
      <tr key={i} className={E.evo[i] ? "" : "row-off"}>
        <td><input type="checkbox" id={"evo-" + i} checked={!!E.evo[i]} aria-label={t("pet.ariaEvo", { name: e.name })} onChange={ev => update(s => { s.ext.evo[i] = ev.target.checked; })} /></td>
        <td style={{ whiteSpace: "nowrap" }}><b>{e.name}</b></td>
        <td><Chips items={e.items} /></td>
        <td className="num"><Yang n={e.yang} /></td>
        <td className="num"><Yang n={lineCost(e, px)} /></td>
      </tr>
    );
  });

  const skillRows = X.skills.map((sk, i) => {
    const f = Math.min(E.skills[i][0], 10), to = Math.min(E.skills[i][1], 10), part = to > f ? sk.levels.slice(f, to) : [];
    part.forEach(l => lines.push(l));
    const b = bill(part, px);
    return (
      <tr key={i} className={part.length ? "" : "row-off"}>
        <td>
          <b>{n(sk.name)}</b>
          <span className="sub" style={{ whiteSpace: "normal" }}>{n(sk.bonus)}{to > 0 ? t("pet.atLevel", { value: sk.levels[Math.max(to, 1) - 1].value, lv: Math.max(to, 1) }) : ""}. {t("pet.unlocks", { lv: sk.unlock })}</span>
        </td>
        <td><LevelSelect id={`sk-${i}-0`} labels={SKILL_LEVELS} value={f} aria-label={t("pet.levelNow", { name: n(sk.name) })} onChange={v => update(s => { s.ext.skills[i][0] = v; })} /></td>
        <td><LevelSelect id={`sk-${i}-1`} labels={SKILL_LEVELS} value={to} aria-label={t("pet.levelTarget", { name: n(sk.name) })} onChange={v => update(s => { s.ext.skills[i][1] = v; })} /></td>
        <td>{part.length ? <Chips items={Object.entries(b.need)} /> : <span className="mute">{to <= f && to > 0 ? t("pet.targetAbove") : t("pet.nothing")}</span>}</td>
        <td className="num"><Yang n={b.yang} /></td>
        <td className="num"><Yang n={b.total} /></td>
      </tr>
    );
  });

  const skinRows = X.skins.map((sk, i) => {
    const on = E.skins[i][0], k = E.skins[i][1] && sk.limit ? 2 : 1;
    if (on) lines.push({ yang: sk.yang, items: sk.items, mult: k });
    return (
      <tr key={i} className={on ? "" : "row-off"}>
        <td><input type="checkbox" id={"skin-" + i} checked={!!on} aria-label={t("pet.ariaSkin", { name: n(sk.name) })} onChange={ev => update(s => { s.ext.skins[i][0] = ev.target.checked; })} /></td>
        <td><b>{n(sk.name)}</b><span className="sub" style={{ whiteSpace: "normal", maxWidth: "26ch" }}>{n(sk.bonus)}</span></td>
        <td>{sk.kills ? t("pet.kill", { n: sk.kills[0], mob: n(sk.kills[1]) }) : <span className="mute">{t("pet.noKills")}</span>}</td>
        <td>{sk.limit ? <label style={{ whiteSpace: "nowrap" }}><input type="checkbox" id={"skin2-" + i} checked={!!E.skins[i][1]} onChange={ev => update(s => { s.ext.skins[i][1] = ev.target.checked; })} /> {t("pet.aboveLevel", { lv: sk.limit })}</label> : null}</td>
        <td><Chips items={sk.items.map(([n, q]) => [n, q * k])} /></td>
        <td className="num"><Yang n={sk.yang * k} /></td>
        <td className="num"><Yang n={lineCost(sk, px) * k} /></td>
      </tr>
    );
  });

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("pet.title")}</h2>
      <p className="intro mute">{t("pet.intro")}</p>
      <div className="sys">
        <div className="stack">
          <section className="card">
            <h2>{t("pet.evolutions")}</h2>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table id="pet-evo">
                <thead><tr><th>{t("common.include")}</th><th>{t("pet.evolution")}</th><th>{t("common.items")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{evoRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("pet.skills")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>{t("pet.skillsHelp")}</p>
            <div className="scrollx">
              <table id="pet-skills">
                <thead><tr><th>{t("common.skill")}</th><th>{t("common.now")}</th><th>{t("common.target")}</th><th>{t("pet.itemsRange")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{skillRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("pet.skins")}</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}><Rich text={t("pet.skinsHelp")} /></p>
            <div className="scrollx">
              <table id="pet-skins">
                <thead><tr><th>{t("common.include")}</th><th>{t("pet.skin")}</th><th>{t("pet.task")}</th><th>{t("pet.double")}</th><th>{t("common.items")}</th><th className="num">Yang</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{skinRows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label={t("pet.billAria")}>
          <Bill id="pet-bill" bill={bill(lines, px)} px={px} empty={t("pet.empty")} />
        </aside>
      </div>
    </>
  );
}
