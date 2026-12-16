import { useApp } from "../store/useApp.js";
import { priceOf, bill, lineCost, cheapestRecipe, PASSIVE_LEVELS, readings } from "../lib/bills.js";
import { short, qty } from "../lib/format.js";
import Icon from "../components/Icon.jsx";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import LevelSelect from "../components/LevelSelect.jsx";
import { useT, Rich } from "../i18n/index.jsx";
import { useName } from "../i18n/index.jsx";

const READ_CHANCE = 0.5;   // fishing and mining books work half the time

function LevelPair({ skill, from, to }) {
  const t = useT();
  const n = useName();
  const { update } = useApp.getState();
  return (
    <>
      <td><LevelSelect id={skill.key + "-0"} labels={PASSIVE_LEVELS} value={from} aria-label={t("pet.levelNow", { name: n(skill.name) })} onChange={v => update(s => { s.ext[skill.key][0] = v; })} /></td>
      <td><LevelSelect id={skill.key + "-1"} labels={PASSIVE_LEVELS} value={to} aria-label={t("pet.levelTarget", { name: n(skill.name) })} onChange={v => update(s => { s.ext[skill.key][1] = v; })} /></td>
    </>
  );
}

export default function Passives() {
  const t = useT();
  const n = useName();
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
    perGrade.forEach((count, g) => { if (count) sub.push({ mult: count, ...books[g] }); });
    if (total) helpersOf(p).forEach(h => sub.push({ mult: total, ...h }));
    lines.push(...sub);
    return (
      <tr key={p.key} className={total ? "" : "row-off"}>
        <td><span className="name"><Icon name={p.icon} size={28} /><span><b>{n(p.name)}</b><span className="sub">{t(p.helper === "normal" ? "pas.normalHelpers" : "pas.passiveHelpers")}</span></span></span></td>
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
    const f = Math.min(E[p.key][0], 40), to = Math.min(E[p.key][1], 40), need = to > f ? readings(f, to) : 0, count = need / READ_CHANCE;
    if (need) lines.push({ mult: count, ...bookLine });
    return (
      <tr key={p.key} className={need ? "" : "row-off"}>
        <td><span className="name"><Icon name={p.book} size={28} /><span><b>{n(p.name)}</b><span className="sub">{n(p.book)}</span></span></span></td>
        <LevelPair skill={p} from={f} to={to} />
        <td className="num">{need}</td>
        <td className="num">{qty(count)}</td>
        <td className="num"><Yang n={count * lineCost(bookLine, px)} /></td>
      </tr>
    );
  });

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("pas.title")}</h2>
      <p className="intro mute">{t("pas.intro")}</p>
      <div className="sys">
        <div className="stack" id="prof-cards">
          <section className="card">
            <div className="toolhead"><h2>{t("pas.skills")}</h2></div>
            <p className="pad mute" style={{ paddingTop: 0, margin: 0, maxWidth: "85ch" }}><Rich text={t("pas.help")} href="#scrolls" /></p>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>{t("pas.perRead")}</th><th>{t("pas.madeFrom")}</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>
                  {books.map((b, g) => <tr key={g}><td>{t("pas.book", { grade: t("pas.grade" + g) })}</td><td><Chips items={b.items} /></td><td className="num"><Yang n={lineCost(b, px)} /></td></tr>)}
                  <tr><td><span className="name"><Icon name="Concentrated reading (Passive)" size={24} />{n("Concentrated reading (Passive)")}</span></td><td><Chips items={crp.items} /></td><td className="num"><Yang n={lineCost(crp, px)} /></td></tr>
                  <tr><td><span className="name"><Icon name="Exorcism scroll (Passive)" size={24} />{n("Exorcism scroll (Passive)")}</span></td><td><Chips items={esp.items} /></td><td className="num"><Yang n={lineCost(esp, px)} /></td></tr>
                </tbody>
              </table>
            </div>
            <div className="scrollx" style={{ marginTop: 14 }}>
              <table>
                <thead><tr><th>{t("common.skill")}</th><th>{t("common.now")}</th><th>{t("common.target")}</th><th className="num">{t("pas.readings")}</th><th className="num">{t("pas.books")}</th><th className="num">{t("pas.eachHelper")}</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{bookRows}</tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <div className="toolhead"><h2>{t("pas.profTitle")}</h2></div>
            <p className="pad mute" style={{ paddingTop: 0, paddingBottom: 6, margin: 0, maxWidth: "85ch" }}>{t("pas.profHelp")}</p>
            <div className="pad" style={{ paddingTop: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px" }}>
              <span className="mute">{t("pas.oneBook")}</span>
              {bookLine.items.map(([name, q]) => <span key={name} style={{ display: "inline-flex", alignItems: "center", gap: 4, whiteSpace: "nowrap" }}><Icon name={name} size={24} />{qty(q)}× {n(name)}</span>)}
              <span style={{ whiteSpace: "nowrap" }}>{short(B.yang)} Yang</span>
              <span className="mute" style={{ whiteSpace: "nowrap" }}>= <Yang n={lineCost(bookLine, px)} /> {t("pas.withPrices")}</span>
            </div>
            <div className="scrollx" style={{ marginTop: 8 }}>
              <table>
                <thead><tr><th>{t("common.skill")}</th><th>{t("common.now")}</th><th>{t("common.target")}</th><th className="num">{t("pas.readingsNeeded")}</th><th className="num">{t("pas.booksAvg")}</th><th className="num">{t("common.cost")}</th></tr></thead>
                <tbody>{profRows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label={t("pas.billAria")}>
          <Bill id="prof-bill" bill={bill(lines, px)} px={px} empty={t("pas.empty")} />
        </aside>
      </div>
    </>
  );
}
