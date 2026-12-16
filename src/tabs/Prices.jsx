import { useState } from "react";
import { useApp } from "../store/useApp.js";
import { mats } from "../data/defaults.js";
import { parseNum, full, short } from "../lib/format.js";
import Icon from "../components/Icon.jsx";
import CommitInput from "../components/CommitInput.jsx";
import { useT, Rich } from "../i18n/index.jsx";
import { useName } from "../i18n/index.jsx";

export function PriceRow({ id, name, label, value }) {
  const t = useT();
  const [bad, setBad] = useState(false);
  const commit = text => {
    const n = parseNum(text);
    if (Number.isNaN(n) || n < 0) { setBad(true); return; }
    setBad(false);
    useApp.getState().setPrice(name, n || 0);
  };
  return (
    <div className="prow">
      <Icon name={name} size={30} />
      <label htmlFor={id}>{label}</label>
      <CommitInput id={id} inputMode="decimal" value={value ? short(value) : ""} placeholder={t("common.noPrice")} onCommit={commit} />
      <div className="full">{bad ? <span className="miss">{t("prices.bad")}</span> : value ? full(value) + " Yang" : <span className="miss">{t("prices.none")}</span>}</div>
    </div>
  );
}

export default function Prices() {
  const t = useT();
  const n = useName();
  const prices = useApp(s => s.settings.prices);
  const gaya = useApp(s => s.settings.gaya);
  const xmats = useApp(s => s.data.xmats);
  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("prices.title")}</h2>
      <p className="intro mute"><Rich text={t("prices.intro")} /></p>
      <div className="pgrid" id="price-grid">
        <PriceRow id="price-gaya" name="Gaya" label={t("prices.gaya")} value={gaya} />
        {mats.map((m, i) => <PriceRow key={m} id={"price-" + i} name={m} label={n(m)} value={prices[m]} />)}
      </div>
      <h2 style={{ fontSize: 22, marginTop: 22 }}>{t("prices.extraTitle")}</h2>
      <p className="intro mute">{t("prices.extraIntro")}</p>
      <div className="pgrid" id="price-grid-x">
        {xmats.map((m, i) => <PriceRow key={m} id={"price-x" + i} name={m} label={n(m)} value={prices[m]} />)}
      </div>
    </>
  );
}
