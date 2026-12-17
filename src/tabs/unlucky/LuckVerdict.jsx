import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { full, short, qty } from "../../lib/format.js";
import { luckWord, oneIn, sharePct, shareText, isUnlucky } from "../../lib/unlucky.js";
import { makeSave, addSave, MAX_SAVES } from "../../lib/luckSaves.js";
import Icon from "../../components/Icon.jsx";
import { wordClass } from "./FailsTable.jsx";
import { useT, useName } from "../../i18n/index.jsx";

export const dateText = (iso, lang) => new Date(iso).toLocaleDateString(lang === "pt" ? "pt-PT" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

function Tile({ label, value, main, yang }) {
  return (
    <div className={"tile" + (main ? " main" : "")}>
      <div className="k">{label}</div>
      <div className="v">{yang ? short(value) : value}</div>
      {yang && <div className="f">{full(value)} Yang</div>}
    </div>
  );
}

// The overall verdict: the headline, the four numbers, the luck bar, what the luck cost, and the buttons.
// cmp: { U, L, none } from compareCost; opened: the saved try last opened (for its "Saved on…" line).
export default function LuckVerdict({ item, chain, result, mine, sim, cmp, anyTyped, input, opened, onClear, saves, onStore, onSaved }) {
  const t = useT();
  const n = useName();
  const lang = useApp(s => s.lang);
  const mats = useApp(s => s.data.allm);
  const [naming, setNaming] = useState(null);   // the name being typed, or null when the save form is closed
  const [msg, setMsg] = useState(null);         // { text, bad, copy }

  const { U, L, none } = cmp;
  const word = luckWord(U, L);
  const extra = mine.paid - sim.avgCost;
  // which side the player is on: the word says so, and for "Normal" the money does
  const unluckySide = isUnlucky(word) || (word === "normal" && extra > 0);
  const side = unluckySide ? U : L;
  const rare = unluckySide ? none : L === 0;
  const runs = sim.runs.toLocaleString("en-US");
  const nIn = oneIn(side);
  const headline = rare ? t("luck.headlineRare", { word: t("luck.word." + word), n: runs })
    : word === "normal" ? t("luck.headlineNormal", { word: t("luck.word." + word) })
    : t(unluckySide ? "luck.headline" : "luck.headlineLucky", { word: t("luck.word." + word), n: nIn === null ? runs : nIn.toLocaleString("en-US") });
  const share = sharePct(1 - side);
  const sideLine = t(unluckySide ? "luck.unluckierThan" : "luck.luckierThan", { pct: share });
  // the rarest single step, shown when no simulated run was as bad as the player's
  let worst = 1;
  mine.segs.forEach(g => g.rows.forEach(x => { if (!x.bad && x.S > 0 && x.U < worst) worst = x.U; }));
  const worstText = oneIn(worst) === null ? t("luck.underMillion") : t("luck.oneIn", { n: oneIn(worst).toLocaleString("en-US") });
  const pos = Math.max(0, Math.min(1, (1 - U + L) / 2));

  const end = chain[result.hops];
  const toLabel = result.hops ? result.to + " " + n(end.n) : result.to;
  const label = { item: n(item.n), from: result.frm, to: toLabel };

  // what the luck cost: materials and scrolls, yours against the average
  const matKeys = [...new Set([...Object.keys(mine.mats), ...Object.keys(sim.mats)])].map(Number)
    .filter(k => (mine.mats[k] || 0) > 1e-9 || (sim.mats[k] || 0) > 1e-9)
    .sort((a, b) => n(mats[a]).localeCompare(n(mats[b])));
  const lines = matKeys.map(k => [mats[k], mine.mats[k] || 0, sim.mats[k] || 0]);
  if (!item.noScroll) S.forEach((sc, k) => { if (mine.scrolls[k] > 1e-9 || sim.scrolls[k] > 0.005) lines.push([sc, mine.scrolls[k], sim.scrolls[k]]); });

  const result0 = { word, U, L, tries: mine.tries, avgTries: sim.totalTries, paid: mine.paid, avgCost: sim.avgCost };
  const startSave = () => { setMsg(null); setNaming(t("luck.saveDefault", { ...label, date: dateText(new Date().toISOString(), lang) })); };
  const doSave = e => {
    e.preventDefault();
    const sv = makeSave(naming, item.n, { frm: result.frm, to: result.to, evo: result.hops }, input, result0);
    const next = addSave(saves, sv);
    if (next.dropped.length && !window.confirm(t("luck.saveFull", { max: MAX_SAVES, name: next.dropped[0].name }))) return;
    if (!onStore(next.list)) { setMsg({ text: t("luck.saveFailed"), bad: true }); return; }
    setNaming(null);
    setMsg({ text: t("luck.savedOk") });
    onSaved(sv);
  };
  const copy = () => {
    const text = shareText(t, {
      ...label, word, pct: share, n: word === "normal" ? null : nIn === null ? runs : nIn.toLocaleString("en-US"), tries: mine.tries,
      avg: sim.totalTries.toFixed(1), short: short(Math.abs(extra)), link: location.origin + location.pathname + "#unlucky", lucky: !unluckySide,
    });
    const done = () => { setMsg({ text: t("luck.copied") }); setTimeout(() => setMsg(m => (m && m.text === t("luck.copied") ? null : m)), 2000); };
    const fail = () => setMsg({ text: t("luck.copyFailed"), bad: true, copy: text });
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fail);
    else fail();
  };

  return (
    <section className="card" aria-label={t("luck.verdict")} id="luck-verdict">
      <h2>{t("luck.verdict")}</h2>
      <div className="pad">
        {!anyTyped && <p className="mute" style={{ margin: "0 0 8px" }}>{t("luck.noFailsYet")}</p>}
        <p className={"luck-head " + wordClass(word)}>{headline}</p>
        <p style={{ margin: "4px 0 0" }}>{sideLine}{rare && unluckySide && worst < 1 ? " " + t("luck.worstStep", { chance: worstText }) : ""}</p>
        {opened && opened.result && opened.result.word && (
          <p className="mute" style={{ margin: "6px 0 0", fontSize: 14 }}>
            {t("luck.savedThen", {
              date: dateText(opened.savedAt, lang), word: t("luck.word." + opened.result.word),
              chance: opened.result.word === "normal" ? "" : " (" + (k => (k === null ? t("luck.underMillion") : t("luck.oneIn", { n: k.toLocaleString("en-US") })))(oneIn(Math.min(opened.result.U ?? 1, opened.result.L ?? 1))) + ")", paid: short(opened.result.paid || 0), avg: short(opened.result.avgCost || 0),
            })} {t("luck.pricesThen")}
          </p>
        )}

        <div className="luckbar" aria-hidden="true">
          <div className="track"><span className="mark" style={{ left: (pos * 100).toFixed(1) + "%" }} /></div>
          <div className="ends"><span>{t("luck.barLucky")}</span><span>{t("luck.barNormal")}</span><span>{t("luck.barUnlucky")}</span></div>
        </div>
      </div>

      <div className="tiles" style={{ margin: "0 14px" }}>
        <Tile label={t("luck.yourTries")} value={mine.tries} />
        <Tile label={t("luck.avgTries")} value={sim.totalTries.toFixed(1)} />
        <Tile label={t("luck.youPaid")} value={mine.paid} yang main />
        <Tile label={t("luck.avgCost")} value={sim.avgCost} yang />
      </div>
      <p className={"verdict pad " + (extra > 0.5 ? "off" : "ok")} style={{ margin: 0 }}>
        {extra > 0.5 ? t("luck.costMore", { full: full(extra), short: short(extra) })
          : extra < -0.5 ? t("luck.costLess", { full: full(-extra), short: short(-extra) }) : ""}
        <span className="sub" style={{ whiteSpace: "normal" }}>{t("luck.atPrices")}</span>
      </p>

      <div className="pad luck-actions">
        {naming === null ? (
          <>
            <button type="button" className="btn" onClick={startSave}>{t("luck.save")}</button>
            <button type="button" className="btn" onClick={copy}>{t("luck.copy")}</button>
            <button type="button" className="linkbtn" onClick={() => { setMsg(null); onClear(); }}>{t("luck.clear")}</button>
          </>
        ) : (
          <form onSubmit={doSave} className="luck-save">
            <label>{t("luck.saveName")} <input type="text" value={naming} maxLength={120} autoFocus onChange={e => setNaming(e.target.value)} /></label>
            <button type="submit" className="btn">{t("luck.saveGo")}</button>
            <button type="button" className="linkbtn" onClick={() => setNaming(null)}>{t("luck.cancel")}</button>
          </form>
        )}
        {msg && <span className={msg.bad ? "n2" : "luck-ok"} role="status">{msg.text}</span>}
        {msg && msg.copy && <textarea className="luck-copy" readOnly value={msg.copy} onFocus={e => e.target.select()} />}
      </div>

      <h2 style={{ fontSize: 20, padding: "4px 14px 0" }}>{t("luck.whatItCost")}</h2>
      <div className="scrollx" style={{ marginTop: 8 }}>
        <table id="luck-cost">
          <thead><tr><th>{t("luck.item")}</th><th className="num">{t("luck.youUsed")}</th><th className="num">{t("luck.average")}</th><th className="num">{t("luck.difference")}</th></tr></thead>
          <tbody>
            {lines.map(([name, a, b]) => {
              const d = a - b;
              return (
                <tr key={name}>
                  <td><span className="name"><Icon name={name} size={26} />{n(name)}</span></td>
                  <td className="num">{qty(a)}</td>
                  <td className="num">{qty(b)}</td>
                  <td className={"num " + (d > 0.05 ? "n1" : d < -0.05 ? "luck-ok" : "mute")}>{Math.abs(d) < 0.05 ? "0" : (d > 0 ? "+" : "−") + qty(Math.abs(d))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
