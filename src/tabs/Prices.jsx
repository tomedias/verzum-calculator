import { useState } from "react";
import { useApp } from "../store/useApp.js";
import { mats } from "../data/defaults.js";
import { parseNum, full, short } from "../lib/format.js";
import Icon from "../components/Icon.jsx";
import CommitInput from "../components/CommitInput.jsx";

function PriceRow({ id, name, label, value }) {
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
      <CommitInput id={id} inputMode="decimal" value={value ? short(value) : ""} placeholder="No price" onCommit={commit} />
      <div className="full">{bad ? <span className="miss">Use a number like 14kk</span> : value ? full(value) + " Yang" : <span className="miss">No price yet</span>}</div>
    </div>
  );
}

export default function Prices() {
  const prices = useApp(s => s.settings.prices);
  const gaya = useApp(s => s.settings.gaya);
  const xmats = useApp(s => s.data.xmats);
  return (
    <>
      <h2 style={{ fontSize: 28 }}>Material prices</h2>
      <p className="intro mute">The price of one piece, in Yang. You can type shorthand: <b>250k</b> is 250,000, <b>7.5kk</b> is 7,500,000 and <b>1.2kkk</b> is 1,200,000,000. Prices are used straight away on the Calculator tab.</p>
      <div className="pgrid" id="price-grid">
        <PriceRow id="price-gaya" name="Gaya" label="Gaya (1 Gaya)" value={gaya} />
        {mats.map((m, i) => <PriceRow key={m} id={"price-" + i} name={m} label={m} value={prices[m]} />)}
      </div>
      <h2 style={{ fontSize: 22, marginTop: 22 }}>Pet, passives and tools</h2>
      <p className="intro mute">Extra items used by the Pet and Passives tabs and by the fishing pole and pickaxe. A Blessing scroll uses the price set under Scrolls and rules.</p>
      <div className="pgrid" id="price-grid-x">
        {xmats.map((m, i) => <PriceRow key={m} id={"price-x" + i} name={m} label={m} value={prices[m]} />)}
      </div>
    </>
  );
}
