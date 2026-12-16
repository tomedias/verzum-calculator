import { useApp } from "../store/useApp.js";
import { priceOf, bill, lineCost } from "../lib/bills.js";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import LevelSelect from "../components/LevelSelect.jsx";

const SKILL_LEVELS = ["Locked", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];

export default function Pet() {
  const settings = useApp(s => s.settings);
  const X = useApp(s => s.data.extra);
  const { update } = useApp.getState();
  const E = settings.ext, px = priceOf(settings);
  const lines = [];   // everything ticked, collected while the tables are drawn; the bill adds it up

  const evoRows = X.evo.map((e, i) => {
    if (E.evo[i]) lines.push(e);
    return (
      <tr key={i} className={E.evo[i] ? "" : "row-off"}>
        <td><input type="checkbox" id={"evo-" + i} checked={!!E.evo[i]} aria-label={"Include evolution " + e.name} onChange={ev => update(s => { s.ext.evo[i] = ev.target.checked; })} /></td>
        <td style={{ whiteSpace: "nowrap" }}><b>{e.name}</b></td>
        <td><Chips items={e.items} /></td>
        <td className="num"><Yang n={e.yang} /></td>
        <td className="num"><Yang n={lineCost(e, px)} /></td>
      </tr>
    );
  });

  const skillRows = X.skills.map((sk, i) => {
    const f = Math.min(E.skills[i][0], 10), t = Math.min(E.skills[i][1], 10), part = t > f ? sk.levels.slice(f, t) : [];
    part.forEach(l => lines.push(l));
    const b = bill(part, px);
    return (
      <tr key={i} className={part.length ? "" : "row-off"}>
        <td>
          <b>{sk.name}</b>
          <span className="sub" style={{ whiteSpace: "normal" }}>{sk.bonus}{t > 0 ? " " + sk.levels[Math.max(t, 1) - 1].value + " at level " + Math.max(t, 1) : ""}. Unlocks at pet level {sk.unlock}.</span>
        </td>
        <td><LevelSelect id={`sk-${i}-0`} labels={SKILL_LEVELS} value={f} aria-label={sk.name + " level now"} onChange={v => update(s => { s.ext.skills[i][0] = v; })} /></td>
        <td><LevelSelect id={`sk-${i}-1`} labels={SKILL_LEVELS} value={t} aria-label={sk.name + " target level"} onChange={v => update(s => { s.ext.skills[i][1] = v; })} /></td>
        <td>{part.length ? <Chips items={Object.entries(b.need)} /> : <span className="mute">{t <= f && t > 0 ? "Target must be above the current level" : "Nothing selected"}</span>}</td>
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
        <td><input type="checkbox" id={"skin-" + i} checked={!!on} aria-label={"Include skin " + sk.name} onChange={ev => update(s => { s.ext.skins[i][0] = ev.target.checked; })} /></td>
        <td><b>{sk.name}</b><span className="sub" style={{ whiteSpace: "normal", maxWidth: "26ch" }}>{sk.bonus}</span></td>
        <td>{sk.kills ? `Kill ${sk.kills[0]}× ${sk.kills[1]}` : <span className="mute">No kills needed</span>}</td>
        <td>{sk.limit ? <label style={{ whiteSpace: "nowrap" }}><input type="checkbox" id={"skin2-" + i} checked={!!E.skins[i][1]} onChange={ev => update(s => { s.ext.skins[i][1] = ev.target.checked; })} /> above level {sk.limit}</label> : null}</td>
        <td><Chips items={sk.items.map(([n, q]) => [n, q * k])} /></td>
        <td className="num"><Yang n={sk.yang * k} /></td>
        <td className="num"><Yang n={lineCost(sk, px) * k} /></td>
      </tr>
    );
  });

  return (
    <>
      <h2 style={{ fontSize: 28 }}>Pet</h2>
      <p className="intro mute">Tick the evolutions and skins you want and set the skill levels. The bill on the right adds everything up with your prices. Pet type upgrades and snacks are not included.</p>
      <div className="sys">
        <div className="stack">
          <section className="card">
            <h2>Evolutions</h2>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table id="pet-evo">
                <thead><tr><th>Include</th><th>Evolution</th><th>Items</th><th className="num">Yang</th><th className="num">Cost</th></tr></thead>
                <tbody>{evoRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>Skills</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>Level 1 is the unlock. Pick the level the skill is at now and the level you want.</p>
            <div className="scrollx">
              <table id="pet-skills">
                <thead><tr><th>Skill</th><th>Now</th><th>Target</th><th>Items for this range</th><th className="num">Yang</th><th className="num">Cost</th></tr></thead>
                <tbody>{skillRows}</tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>Skins</h2>
            <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>Tick <b>Double price</b> if you are above the dungeon's level limit and have not done the kills: the Yang and every item are doubled.</p>
            <div className="scrollx">
              <table id="pet-skins">
                <thead><tr><th>Include</th><th>Skin</th><th>Task</th><th>Double price</th><th>Items</th><th className="num">Yang</th><th className="num">Cost</th></tr></thead>
                <tbody>{skinRows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label="Pet bill">
          <Bill id="pet-bill" bill={bill(lines, px)} px={px} empty="Nothing selected yet. Tick an evolution or a skin, or set a skill target." />
        </aside>
      </div>
    </>
  );
}
