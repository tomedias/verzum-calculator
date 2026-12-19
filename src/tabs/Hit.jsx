import { useMemo } from "react";
import { useApp } from "../store/useApp.js";
import { hitDamage, WEAPONS, dps, rateFor, hitRate } from "../lib/hit.js";
import { full } from "../lib/format.js";
import CommitInput from "../components/CommitInput.jsx";
import { useT } from "../i18n/index.jsx";

const fmt = n => full(Math.round(n));
const pctOf = n => Math.round(n * 1000) / 10 + "%";

// The Hit damage page: the player types their attack and bonuses, and the target's; the page estimates one hit
// (normal, critical, piercing, both) and the average hit counting the chances, with a step-by-step breakdown.
// The maths is in lib/hit.js; the values are kept in settings.ext.hit.
export default function Hit() {
  const t = useT();
  const H = useApp(s => s.settings.ext.hit);
  const { update } = useApp.getState();
  const r = useMemo(() => hitDamage(H), [H]);
  const rateKey = H.cls + ":" + H.weapon, measured = H.rates[rateKey];
  const using = rateFor(H), builtIn = !measured && using;
  const speed = dps(r.expected, using, H.atkSpeed);
  // a measurement is saved for this class and weapon, at the attack speed it was taken with
  const setMeasure = (k, text) => {
    const v = +text;
    if (!(v > 0)) return;
    update(s => { const h = s.ext.hit, m = h.rates[rateKey] || { hits: 0, seconds: 10, atkSpeed: h.atkSpeed }; h.rates[rateKey] = { ...m, [k]: v, atkSpeed: h.atkSpeed }; });
  };
  const set = (k, v) => update(s => { s.ext.hit[k] = v; });

  // a number box; resistances may be negative
  const num = (k, unit) => (
    <label className="hit-field" key={k}>
      <span>{t("hit." + k)}</span>
      <span className="hit-in">
        <CommitInput id={"hit-" + k} type="number" step="any" value={H[k]}
          onCommit={text => { const v = +text; if (text.trim() !== "" && isFinite(v) && (v >= 0 || /Res$/.test(k))) set(k, v); else if (text.trim() === "") set(k, 0); }} />
        {unit && <span className="mute">{unit}</span>}
      </span>
    </label>
  );
  const check = k => (
    <label className="hit-field hit-check" key={k}>
      <input type="checkbox" id={"hit-" + k} checked={H[k]} onChange={ev => set(k, ev.target.checked)} />
      <span>{t("hit." + k)}</span>
    </label>
  );
  const choice = (k, opts) => (
    <label className="hit-field" key={k}>
      <span>{t("hit." + k)}</span>
      <select className="sel" id={"hit-" + k} value={H[k]} onChange={ev => set(k, ev.target.value)}>
        {opts.map(o => <option key={o} value={o}>{t("hit." + k + "." + o)}</option>)}
      </select>
    </label>
  );
  const row = (key, x) => (
    <tr key={key}>
      <td>{t("hit.kind." + key)}</td>
      <td className="num">{fmt(x.min)} – {fmt(x.max)}</td>
      <td className="num"><b>{fmt(x.avg)}</b></td>
    </tr>
  );

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("hit.title")}</h2>
      <p className="intro mute" style={{ maxWidth: "95ch" }}>{t("hit.intro")}</p>
      <div className="hit-grid">
        <section className="card" aria-label={t("hit.you")}>
          <h2>{t("hit.you")}</h2>
          <div className="pad">
            <h3>{t("hit.attackHead")}</h3>
            {num("atkMin")}{num("atkMax")}{num("extraAtk")}{num("mmAttack", "%")}
            <h3>{t("hit.strengthHead")}</h3>
            {num("monsters", "%")}{num("bosses", "%")}{num("metins", "%")}{num("dungeons", "%")}{num("race", "%")}
            {num("element", "%")}{num("allElements", "%")}
            <h3>{t("hit.hitsHead")}</h3>
            {num("critChance", "%")}{num("critBonus", "%")}{num("pierceChance", "%")}
            {choice("mode", ["normal", "skill"])}
            {H.mode === "skill" ? num("skillDamage", "%") : num("avgDamage", "%")}
          </div>
        </section>

        <section className="card" aria-label={t("hit.targetHead")}>
          <h2>{t("hit.targetHead")}</h2>
          <div className="pad">
            {choice("target", ["boss", "metin", "monster"])}
            {check("inDungeon")}
            {num("defence")}{num("elementRes", "%")}
            {H.mode === "skill" ? num("skillRes", "%") : num("avgRes", "%")}
            {num("critRes", "%")}{num("pierceRes", "%")}
          </div>
        </section>

        <section className="card" aria-label={t("hit.dpsHead")}>
          <h2>{t("hit.dpsHead")}</h2>
          <div className="pad">
            <label className="hit-field"><span>{t("hit.cls")}</span>
              <select className="sel" id="hit-cls" value={H.cls} onChange={ev => update(s => { const c = ev.target.value; s.ext.hit.cls = c; if (!WEAPONS[c].includes(s.ext.hit.weapon)) s.ext.hit.weapon = WEAPONS[c][0]; })}>
                {Object.keys(WEAPONS).map(c => <option key={c} value={c}>{t("hit.cls." + c)}</option>)}
              </select>
            </label>
            <label className="hit-field"><span>{t("hit.weapon")}</span>
              <select className="sel" id="hit-weapon" value={H.weapon} onChange={ev => set("weapon", ev.target.value)}>
                {WEAPONS[H.cls].map(w => <option key={w} value={w}>{t("hit.weapon." + w)}</option>)}
              </select>
            </label>
            {num("atkSpeed", "%")}
            <h3>{t("hit.measureHead")}</h3>
            <p className="sub hit-note">{t("hit.measureHelp")}</p>
            <label className="hit-field"><span>{t("hit.hits")}</span>
              <span className="hit-in"><CommitInput id="hit-hits" type="number" step="1" value={measured ? measured.hits : ""} onCommit={text => setMeasure("hits", text)} /></span>
            </label>
            <label className="hit-field"><span>{t("hit.seconds")}</span>
              <span className="hit-in"><CommitInput id="hit-seconds" type="number" step="any" value={measured ? measured.seconds : 10} onCommit={text => setMeasure("seconds", text)} /></span>
            </label>
            {measured && <p className="sub hit-note">{t("hit.measuredAt", { speed: measured.atkSpeed })}{" "}
              <button type="button" className="linkbtn" onClick={() => update(s => { delete s.ext.hit.rates[rateKey]; })}>{t("hit.useBuiltIn")}</button></p>}
            {builtIn && <p className="sub hit-note">{t("hit.builtIn", { rate: Math.round(hitRate(using, using.atkSpeed) * 100) / 100, speed: using.atkSpeed })}</p>}
            {speed ? <>
              <div className="hit-big"><span className="mute">{t("hit.dps")}</span><b>{fmt(speed.dps)}</b></div>
              <p className="sub hit-note">{t("hit.dpsLine", { rate: Math.round(speed.rate * 100) / 100, plus: fmt(speed.dpsPlus10) })}</p>
            </> : <p className="mute">{t("hit.dpsNone")}</p>}
          </div>
        </section>

        <section className="card hit-result" aria-label={t("hit.resultHead")}>
          <h2>{t("hit.resultHead")}</h2>
          <div className="pad">
            <div className="hit-big"><span className="mute">{t("hit.expected")}</span><b>{fmt(r.expected)}</b></div>
            <p className="sub hit-note">{t("hit.chances", { crit: pctOf(r.chances.crit), pierce: pctOf(r.chances.pierce) })}</p>
            <table className="hit-table">
              <thead><tr><th>{t("hit.kind")}</th><th className="num">{t("hit.range")}</th><th className="num">{t("hit.avg")}</th></tr></thead>
              <tbody>{row("normal", r.normal)}{row("crit", r.crit)}{row("pierce", r.pierce)}{row("critPierce", r.critPierce)}</tbody>
            </table>
            <h3>{t("hit.howHead")}</h3>
            <ol className="hit-steps">
              {r.steps.map((s, i) => (
                <li key={i}>
                  <span>{t("hit.step." + s.key)}{s.pct != null ? " " + (s.pct >= 0 ? "+" : "") + Math.round(s.pct * 100) / 100 + "%" : s.add != null ? " " + (s.add >= 0 ? "+" : "") + fmt(s.add) : ""}</span>
                  <b>{fmt(s.value)}</b>
                </li>
              ))}
              <li><span>{t("hit.step.crit", { x: Math.round(2 * (1 + H.critBonus / 100) * 100) / 100 })}</span><b>{fmt(r.crit.avg)}</b></li>
            </ol>
          </div>
        </section>
      </div>
    </>
  );
}
