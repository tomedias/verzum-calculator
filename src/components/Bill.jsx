import Icon from "./Icon.jsx";
import Yang from "./Yang.jsx";
import { full, short, qty } from "../lib/format.js";

// The totals panel on the right of the Pet and Passives tabs.
export default function Bill({ id, bill, px, empty }) {
  const names = Object.keys(bill.need).filter(n => bill.need[n] > 1e-9).sort((a, c) => a.localeCompare(c));
  return (
    <div id={id}>
      <div className="pad">
        <div className="mute">Total</div>
        <div className="bigtotal">{short(bill.total)}</div>
        <div className="mute">{full(bill.total)} Yang</div>
      </div>
      {!names.length && !bill.yang ? (
        <p className="pad mute" style={{ paddingTop: 0 }}>{empty}</p>
      ) : (
        <div className="scrollx">
          <table>
            <thead><tr><th>To collect</th><th className="num">Amount</th><th className="num">Price each</th><th className="num">Cost</th></tr></thead>
            <tbody>
              {names.map(n => {
                const p = px(n);
                return (
                  <tr key={n}>
                    <td><span className="name"><Icon name={n} size={26} />{n}</span></td>
                    <td className="num">{qty(bill.need[n])}</td>
                    <td className="num">{p ? <Yang n={p} /> : n === "Blessing scroll" ? <a href="#scrolls">Free</a> : <a className="miss" href="#prices">No price</a>}</td>
                    <td className="num"><Yang n={bill.need[n] * p} /></td>
                  </tr>
                );
              })}
              <tr><td><b>Yang fees</b></td><td></td><td></td><td className="num"><Yang n={bill.yang} /></td></tr>
              <tr><td><b>Total</b></td><td></td><td></td><td className="num"><b><Yang n={bill.total} /></b></td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
