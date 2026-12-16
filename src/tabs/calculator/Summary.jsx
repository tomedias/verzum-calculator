import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { qty } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";

// Materials for the chosen range, without and with the average number of fails.
export function MaterialsTable({ result: r }) {
  const mats = useApp(s => s.data.allm);
  const prices = useApp(s => s.settings.prices);
  const keys = Object.keys(r.need).map(Number).filter(k => r.need[k].q > 0 || r.need[k].avg > 1e-9).sort((a, b) => mats[a].localeCompare(mats[b]));
  return (
    <table id="need">
      <thead><tr><th>Material</th><th className="num">If nothing fails</th><th className="num">Average</th><th className="num">Price each</th><th className="num">Average cost</th></tr></thead>
      <tbody>
        {keys.map(k => {
          const m = mats[k], p = +prices[m] || 0, e = r.need[k];
          return (
            <tr key={k}>
              <td><span className="name"><Icon name={m} size={26} />{m}</span></td>
              <td className="num">{qty(e.q)}</td>
              <td className="num">{qty(e.avg)}</td>
              <td className="num">{p ? <Yang n={p} /> : <a className="miss" href="#prices">No price</a>}</td>
              <td className="num"><Yang n={e.avg * p} /></td>
            </tr>
          );
        })}
        {!keys.length && <tr><td colSpan={5} className="mute">No materials needed for this range.</td></tr>}
      </tbody>
    </table>
  );
}

// How many of each scroll the plan uses on average.
export function ScrollsTable({ result: r }) {
  return (
    <table id="use">
      <thead><tr><th>Scroll</th><th className="num">Average used</th><th className="num">Price each</th><th className="num">Average cost</th></tr></thead>
      <tbody>
        {S.map((s, k) => (
          <tr key={k} className={r.use[k] > 1e-9 ? "" : "dim"}>
            <td><span className="name"><Icon name={s} size={26} />{s}</span></td>
            <td className="num">{qty(r.use[k])}</td>
            <td className="num"><Yang n={r.c[k]} /></td>
            <td className="num"><Yang n={r.use[k] * r.c[k]} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function CostBreakdown({ totals: T }) {
  const lines = [["Upgrade fees", "yang"], ["Gaya", "gaya"], ["Materials", "mat"], ["Scrolls", "scroll"]];
  return (
    <table id="split">
      <thead><tr><th></th><th className="num">If nothing fails</th><th className="num">Average, your plan</th></tr></thead>
      <tbody>
        {lines.map(([label, key]) => (
          <tr key={key}><td>{label}</td><td className="num"><Yang n={T.nofail[key]} /></td><td className="num"><Yang n={T.avg[key]} /></td></tr>
        ))}
        <tr><td><b>Total</b></td><td className="num"><b><Yang n={T.nofail.total} /></b></td><td className="num"><b><Yang n={T.avg.total} /></b></td></tr>
      </tbody>
    </table>
  );
}
