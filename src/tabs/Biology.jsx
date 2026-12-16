import { useApp } from "../store/useApp.js";
import { priceOf, bill } from "../lib/bills.js";
import { missionPlan, dhm, TOOLS } from "../lib/biology.js";
import { qty } from "../lib/format.js";
import Yang from "../components/Yang.jsx";
import Chips from "../components/Chips.jsx";
import Bill from "../components/Bill.jsx";
import CommitInput from "../components/CommitInput.jsx";
import { PriceRow } from "./Prices.jsx";
import { useT, useName } from "../i18n/index.jsx";

// 4530 minutes -> "3 d 3 h 30 min"; nothing at all -> "-".
const time = min => {
  if (min < 0.5) return "-";
  const [d, h, m] = dhm(min);
  return [d && d + " d", h && h + " h", m && m + " min"].filter(Boolean).join(" ");
};
const help = { paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" };

export default function Biology() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const B = useApp(s => s.data.extra.biology);
  const { update } = useApp.getState();
  const E = settings.ext.bio, px = priceOf(settings);
  const last = B.length - 1;
  const from = Math.min(E.from, last), to = Math.min(E.to, last);
  const label = m => t("bio.mission", { lv: m.level, count: m.count, item: n(m.item) });

  const lines = [];
  let minutes = 0, tries = 0;
  const rows = B.map((m, i) => {
    const on = i >= from && i <= to;
    const P = missionPlan(m, { done: i === from ? E.done : 0, chance: E.chance[m.npc].map(c => c / 100), elixir: E.elixir, timer: E.timer, event: E.event }, px);
    if (on) { lines.push(...P.lines); minutes += P.minutes; tries += P.tries; }
    const tool = (x, count) => (
      <>
        {qty(count)}
        {x.made && count > 0 ? <span className="sub">{t("bio.made")}</span> : null}
      </>
    );
    return (
      <tr key={i} className={on ? "" : "row-off"}>
        <td>
          <b>{label(m)}</b>
          <span className="sub" style={{ whiteSpace: "normal" }}>{m.reward.map(n).join(", ")}</span>
        </td>
        <td><Chips items={[["Yang", P.offer.yang], ...P.offer.items]} /></td>
        <td className="num">{qty(P.tries)}</td>
        <td className="num">{E.elixir ? tool(P.elixir, P.tries) : <span className="mute">-</span>}</td>
        <td className="num">{E.timer ? tool(P.timer, P.waits) : <span className="mute">-</span>}</td>
        <td className="num">{time(P.minutes)}</td>
        <td className="num"><Yang n={bill(P.lines, px).total} /></td>
      </tr>
    );
  });

  const missionSelect = (key, value, aria) => (
    <select className="sel" id={"bio-" + key} value={value} aria-label={aria} onChange={ev => update(s => { s.ext.bio[key] = +ev.target.value; if (key === "from") s.ext.bio.done = 0; })}>
      {B.map((m, i) => <option key={i} value={i}>{label(m)}</option>)}
    </select>
  );
  const check = (key, text) => (
    <label className="chk" style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <input type="checkbox" id={"bio-" + key} checked={E[key]} onChange={ev => update(s => { s.ext.bio[key] = ev.target.checked; })} />
      {text}
    </label>
  );
  const chanceInput = (npc, k, aria) => (
    <CommitInput className="fld" style={{ width: 70 }} id={`bio-chance-${npc}-${k}`} inputMode="decimal" aria-label={aria} value={E.chance[npc][k]}
      onCommit={text => { const v = parseFloat(String(text).replace(",", ".")); if (v > 0 && v <= 100) update(s => { s.ext.bio.chance[npc][k] = v; }); }} />
  );
  const doneMax = B[from].count;

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("bio.title")}</h2>
      <p className="intro mute">{t("bio.intro")}</p>
      <div className="sys">
        <div className="stack">
          <section className="card">
            <h2>{t("bio.progress")}</h2>
            <div className="scrollx">
              <table id="bio-progress">
                <tbody>
                  <tr><td><b>{t("bio.from")}</b></td><td>{missionSelect("from", from, t("bio.from"))}</td></tr>
                  <tr><td><b>{t("bio.to")}</b></td><td>{missionSelect("to", to, t("bio.to"))}</td></tr>
                  <tr>
                    <td><b>{t("bio.done")}</b></td>
                    <td>
                      <CommitInput className="fld" style={{ width: 70 }} id="bio-done" inputMode="numeric" aria-label={t("bio.done")} value={E.done}
                        onCommit={text => { const v = Math.floor(+text); if (v >= 0) update(s => { s.ext.bio.done = Math.min(v, doneMax); }); }} />
                      <span className="mute"> / {doneMax}</span>
                    </td>
                  </tr>
                  <tr><td><b>{t("bio.skip")}</b></td><td style={{ display: "grid", gap: 6 }}>{check("elixir", t("bio.useElixir"))}{check("timer", t("bio.useTimer"))}{check("event", t("bio.event"))}</td></tr>
                </tbody>
              </table>
            </div>
            {to < from && <p className="pad miss" style={help}>{t("bio.toBelow")}</p>}
          </section>
          <section className="card">
            <h2>{t("bio.chance")}</h2>
            <p className="pad mute" style={help}>{t("bio.chanceHelp")}</p>
            <div className="scrollx">
              <table id="bio-chance">
                <thead><tr><th></th><th>{t("bio.noElixir")}</th><th>{t("bio.withElixir")}</th></tr></thead>
                <tbody>
                  {["bio", "seon"].map(npc => (
                    <tr key={npc}>
                      <td><b>{t("bio.npc." + npc)}</b></td>
                      <td>{chanceInput(npc, 0, t("bio.npc." + npc) + ": " + t("bio.noElixir"))} %</td>
                      <td>{chanceInput(npc, 1, t("bio.npc." + npc) + ": " + t("bio.withElixir"))} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("bio.prices")}</h2>
            <p className="pad mute" style={help}>{t("bio.pricesHelp")}</p>
            <div className="pgrid pad" id="bio-prices" style={{ paddingTop: 0 }}>
              {[TOOLS.bio.elixir, TOOLS.bio.timer, TOOLS.seon.elixir, TOOLS.seon.timer].map((name, i) => (
                <PriceRow key={name} id={"bio-price-" + i} name={name} label={n(name)} value={settings.prices[name]} />
              ))}
            </div>
          </section>
          <section className="card">
            <h2>{t("bio.missions")}</h2>
            <p className="pad mute" style={help}>{t("bio.missionsHelp")}</p>
            <div className="scrollx">
              <table id="bio-missions">
                <thead><tr>
                  <th>{t("bio.missionCol")}</th><th>{t("bio.perTry")}</th><th className="num">{t("bio.tries")}</th>
                  <th className="num">{t("bio.elixirs")}</th><th className="num">{t("bio.timers")}</th>
                  <th className="num">{t(E.timer ? "bio.skipped" : "bio.wait")}</th><th className="num">{t("common.cost")}</th>
                </tr></thead>
                <tbody>{rows}</tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label={t("bio.billAria")}>
          <Bill id="bio-bill" bill={bill(lines, px)} px={px} empty={t("bio.empty")} />
          {lines.length > 0 && (
            <p className="pad mute" id="bio-summary" style={{ paddingTop: 0 }}>
              {t("bio.summaryTries", { n: qty(tries) })}{" "}
              {t(E.timer ? "bio.summarySkipped" : "bio.summaryWait", { time: time(minutes) })}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
