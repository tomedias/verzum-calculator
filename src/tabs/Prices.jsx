import { useEffect, useState } from "react";
import { useApp } from "../store/useApp.js";
import { mats } from "../data/defaults.js";
import { parseNum, full, short } from "../lib/format.js";
import { ageOf, isStale } from "../lib/freshness.js";
import Icon from "../components/Icon.jsx";
import CommitInput from "../components/CommitInput.jsx";
import { AgeLine, PricesAgeSummary } from "../components/Freshness.jsx";
import Sparkline from "../components/Sparkline.jsx";
import { useT, Rich } from "../i18n/index.jsx";
import { useName } from "../i18n/index.jsx";

// Asks for the shared price history once the shared prices have loaded (once per visit), for the trend lines.
export function useLoadHistory() {
  const status = useApp(s => s.db.status);
  useEffect(() => { if (status === "ok") useApp.getState().loadHistory(); }, [status]);
}

export function PriceRow({ id, name, label, value }) {
  const t = useT();
  const [bad, setBad] = useState(false);
  const stale = useApp(s => s.db.on && s.db.status === "ok" && isStale(ageOf(name, s.data, s.settings)));
  const commit = text => {
    const n = parseNum(text);
    if (Number.isNaN(n) || n < 0) { setBad(true); return; }
    setBad(false);
    useApp.getState().setPrice(name, n || 0);
  };
  return (
    <div className={"prow" + (stale ? " stale" : "")}>
      <Icon name={name} size={30} />
      <label htmlFor={id}>{label}</label>
      <CommitInput id={id} inputMode="decimal" value={value ? short(value) : ""} placeholder={t("common.noPrice")} onCommit={commit} />
      <div className="full">{bad ? <span className="miss">{t("prices.bad")}</span> : value ? full(value) + " Yang" : <span className="miss">{t("prices.none")}</span>}</div>
      <AgeLine name={name} value={value || 0} />
      <Sparkline name={name} />
    </div>
  );
}

// Save and Reset for the prices changed in this browser. Shown once the shared prices have loaded and something
// was changed; only an editor can save.
function PriceActions() {
  const t = useT();
  const db = useApp(s => s.db);
  const changed = useApp(s => Object.keys(s.settings.over).length);
  const note = db.note && db.note.where === "prices" ? db.note : null;
  if (db.status !== "ok" || (!changed && !note)) return null;
  const { savePrices, resetPrices } = useApp.getState();
  return (
    <div className="price-actions" id="price-actions">
      {changed > 0 && <>
        <span>{t(db.editor ? "prices.changedEditor" : "prices.changedLocal", { count: changed })}</span>
        {db.editor && <button type="button" className="btn" id="price-save" disabled={db.saving} onClick={savePrices}>{t("prices.save")}</button>}
        <button type="button" className="btn" id="price-reset" disabled={db.saving} onClick={resetPrices}>{t("prices.reset")}</button>
      </>}
      {note && <span style={{ color: note.bad ? "var(--bad)" : "var(--good)" }}>{t(note.key, note.vars)}</span>}
    </div>
  );
}

export default function Prices() {
  useLoadHistory();
  const t = useT();
  const n = useName();
  const prices = useApp(s => s.settings.prices);
  const gaya = useApp(s => s.settings.gaya);
  const allX = useApp(s => s.data.xmats);
  // the perfect dragon stones get a section of their own (the Damage tab buys them on the market)
  const isStone = m => /^(Legendary|Mythic) dragon \w+ \(\w+\)$/.test(m);
  const xmats = allX.filter(m => !isStone(m)), stones = allX.filter(isStone);
  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("prices.title")}</h2>
      <p className="intro mute"><Rich text={t("prices.intro")} /></p>
      <PriceActions />
      <PricesAgeSummary names={["Gaya", ...mats, ...allX]} />
      <div className="pgrid" id="price-grid">
        <PriceRow id="price-gaya" name="Gaya" label={t("prices.gaya")} value={gaya} />
        {mats.map((m, i) => <PriceRow key={m} id={"price-" + i} name={m} label={n(m)} value={prices[m]} />)}
      </div>
      <h2 style={{ fontSize: 22, marginTop: 22 }}>{t("prices.extraTitle")}</h2>
      <p className="intro mute">{t("prices.extraIntro")}</p>
      <div className="pgrid" id="price-grid-x">
        {xmats.map((m, i) => <PriceRow key={m} id={"price-x" + i} name={m} label={n(m)} value={prices[m]} />)}
      </div>
      {stones.length > 0 && <>
        <h2 style={{ fontSize: 22, marginTop: 22 }}>{t("prices.alchemyTitle")}</h2>
        <p className="intro mute">{t("prices.alchemyIntro")}</p>
        <div className="pgrid" id="price-grid-alchemy">
          {stones.map((m, i) => <PriceRow key={m} id={"price-a" + i} name={m} label={n(m)} value={prices[m]} />)}
        </div>
      </>}
    </>
  );
}
