import { useApp } from "../store/useApp.js";
import { priceOf, bill, lineCost, cheapestRecipe, PASSIVE_LEVELS, readings } from "../lib/bills.js";
import { short, qty } from "../lib/format.js";
import Icon from "../components/Icon.jsx";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import LevelSelect from "../components/LevelSelect.jsx";

const GRADES = ["Normal levels, to M1", "Master, to G1", "Grand Master, to P"];
const READ_CHANCE = 0.5;   // fishing and mining books work half the time

function LevelPair({ skill, from, to }) {
  const { update } = useApp.getState();
  return (
    <>
      <td><LevelSelect id={skill.key + "-0"} labels={PASSIVE_LEVELS} value={from} aria-label={skill.name + " level now"} onChange={v => update(s => { s.ext[skill.key][0] = v; })} /></td>
      <td><LevelSelect id={skill.key + "-1"} labels={PASSIVE_LEVELS} value={to} aria-label={skill.name + " target level"} onChange={v => update(s => { s.ext[skill.key][1] = v; })} /></td>
    </>
  );
}

export default function Passives() {
  const settings = useApp(s => s.settings);
  const X = useApp(s => s.data.extra);
  const E = settings.ext, px = priceOf(settings);
  const lines = [];   // everything selected; the bill adds it up

  // The four book passives: one book per grade, and every read uses a Concentrated reading and an Exorcism scroll, so no read fails.
  const books = X.pbooks.map(items => ({ yang: 0, items }));
  const crp = cheapestRecipe(X.crp, px), esp = cheapestRecipe(X.esp, px);
  const helpersOf = p => p.helper === "normal"
    ? [{ yang: 0, items: [["Concentrated reading", 1]] }, { yang: 0, items: [["Exorcism scroll", 1]] }]
    : [crp, esp];

  const bookRows = X.passives4.map(p => {
    const f = Math.min(E[p.key][0], 40), to = Math.min(E[p.key][1], 40), perGrade = [0, 0, 0], sub = [];
    for (let i = f; i < to; i++) perGrade[i < 20 ? 0 : i < 30 ? 1 : 2] += i < 20 ? 1 : i - 19;
    const total = perGrade[0] + perGrade[1] + perGrade[2];
    perGrade.forEach((n, g) => { if (n) sub.push({ mult: n, ...books[g] }); });
    if (total) helpersOf(p).forEach(h => sub.push({ mult: total, ...h }));
    lines.push(...sub);
    return (
      <tr key={p.key} className={total ? "" : "row-off"}>
        <td><span className="name"><Icon name={p.icon} size={28} /><span><b>{p.name}</b><span className="sub">{p.helper === "normal" ? "Normal helpers" : "Passive helpers"}</span></span></span></td>
        <LevelPair skill={p} from={f} to={to} />
        <td className="num">{total}</td>
        <td className="num">{perGrade.join(", ")}</td>
        <td className="num">{total}</td>
        <td className="num"><Yang n={bill(sub, px).total} /></td>
      </tr>
    );
  });

  // Fishing and mining: the book is made with whichever of the two gems is cheaper.
  const B = X.book;
  const gem = px(B.gems[1]) && (!px(B.gems[0]) || px(B.gems[1]) < px(B.gems[0])) ? B.gems[1] : B.gems[0];
  const bookLine = { yang: B.yang, items: [["Skill Book Page", B.pages], [gem, 1]] };
  const profRows = X.passive.map(p => {
    const f = Math.min(E[p.key][0], 40), to = Math.min(E[p.key][1], 40), n = to > f ? readings(f, to) : 0, count = n / READ_CHANCE;
    if (n) lines.push({ mult: count, ...bookLine });
    return (
      <tr key={p.key} className={n ? "" : "row-off"}>
        <td><span className="name"><Icon name={p.book} size={28} /><span><b>{p.name}</b><span className="sub">{p.book}</span></span></span></td>
        <LevelPair skill={p} from={f} to={to} />
        <td className="num">{n}</td>
        <td className="num">{qty(count)}</td>
        <td className="num"><Yang n={count * lineCost(bookLine, px)} /></td>
      </tr>
    );
  });

  return (
    <>
      <h2 style={{ fontSize: 28 }}>Passives</h2>
      <p className="intro mute">Books needed to raise each passive skill. The fishing pole and the pickaxe are in the item list on the Calculator tab, under Tools.</p>
      <div className="sys">
        <div className="stack" id="prof-cards">
          <section className="card">
            <div className="toolhead"><h2>Passive skills</h2></div>
            <p className="pad mute" style={{ paddingTop: 0, margin: 0, maxWidth: "85ch" }}>Readings needed: 20 to M1, 55 to G1, 155 to P. Every read uses one book, one Concentrated reading and one Exorcism scroll, so no read fails. Brave warrior, Dragon God's Warrior and Champion of the dungeons use the Passive versions of the two helpers; Leadership uses the normal ones. The Passive helpers and the books are crafted, not bought: their recipes are listed under <a href="#scrolls">Scrolls and rules</a>, and the cheapest recipe is used.</p>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>Needed per read</th><th>Made from</th><th className="num">Cost</th></tr></thead>
                <tbody>
                  {books.map((b, g) => <tr key={g}><td>Book: {GRADES[g]}</td><td><Chips items={b.items} /></td><td className="num"><Yang n={lineCost(b, px)} /></td></tr>)}
                  <tr><td><span className="name"><Icon name="Concentrated reading (Passive)" size={24} />Concentrated reading (Passive)</span></td><td><Chips items={crp.items} /></td><td className="num"><Yang n={lineCost(crp, px)} /></td></tr>
                  <tr><td><span className="name"><Icon name="Exorcism scroll (Passive)" size={24} />Exorcism scroll (Passive)</span></td><td><Chips items={esp.items} /></td><td className="num"><Yang n={lineCost(esp, px)} /></td></tr>
                </tbody>
              </table>
            </div>
            <div className="scrollx" style={{ marginTop: 14 }}>
              <table>
                <thead><tr><th>Skill</th><th>Now</th><th>Target</th><th className="num">Readings</th><th className="num">Books (M, G, P)</th><th className="num">Of each helper</th><th className="num">Cost</th></tr></thead>
                <tbody>{bookRows}</tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="toolhead"><h2>Fishing and mining skills</h2></div>
            <p className="pad mute" style={{ paddingTop: 0, paddingBottom: 6, margin: 0, maxWidth: "85ch" }}>Successful readings needed: 20 to M1, 55 to G1, 155 to P. A reading works 50% of the time, so on average it takes two books for each successful reading.</p>
            <div className="pad" style={{ paddingTop: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px" }}>
              <span className="mute">One book:</span>
              {bookLine.items.map(([n, q]) => <span key={n} style={{ display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}><Icon name={n} size={24} />{qty(q)}× {n}</span>)}
              <span style={{ whiteSpace: "nowrap" }}>{short(B.yang)} Yang</span>
              <span className="mute" style={{ whiteSpace: "nowrap" }}>= <Yang n={lineCost(bookLine, px)} /> with your prices</span>
            </div>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>Skill</th><th>Now</th><th>Target</th><th className="num">Readings needed</th><th className="num">Books on average</th><th className="num">Cost</th></tr></thead>
                <tbody>{profRows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label="Passives bill">
          <Bill id="prof-bill" bill={bill(lines, px)} px={px} empty="Nothing selected yet. Set a target above the current level." />
        </aside>
      </div>
    </>
  );
}
