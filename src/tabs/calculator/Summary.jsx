import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { qty } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";

// Materials for the chosen range, without and with the average number of fails.
export function MaterialsTable({ result: r }) {
  const t = useT();
  const n = useName();
  const mats = useApp(s => s.data.allm);
  const prices = useApp(s => s.settings.prices);
  const keys = Object.keys(r.need).map(Number).filter(k => r.need[k].q > 0 || r.need[k].avg > 1e-9).sort((a, b) => n(mats[a]).localeCompare(n(mats[b])));
  return (
    <table id="need">
      <thead><tr><th>{t("sum.material")}</th><th className="num">{t("calc.nofail")}</th><th className="num">{t("sum.average")}</th><th className="num">{t("bill.priceEach")}</th><th className="num">{t("sum.avgCost")}</th></tr></thead>
      <tbody>
        {keys.map(k => {
          const m = mats[k], p = +prices[m] || 0, e = r.need[k];
          return (
            <tr key={k}>
              <td><span className="name"><Icon name={m} size={26} />{n(m)}</span></td>
              <td className="num">{qty(e.q)}</td>
              <td className="num">{qty(e.avg)}</td>
              <td className="num">{p ? <Yang n={p} /> : <a className="miss" href="#prices">{t("common.noPrice")}</a>}</td>
              <td className="num"><Yang n={e.avg * p} /></td>
            </tr>
          );
        })}
        {!keys.length && <tr><td colSpan={5} className="mute">{t("sum.noMats")}</td></tr>}
      </tbody>
    </table>
  );
}

// How many of each scroll the plan uses on average.
export function ScrollsTable({ result: r }) {
  const t = useT();
  const n = useName();
  return (
    <table id="use">
      <thead><tr><th>{t("sum.scroll")}</th><th className="num">{t("sum.avgUsed")}</th><th className="num">{t("bill.priceEach")}</th><th className="num">{t("sum.avgCost")}</th></tr></thead>
      <tbody>
        {S.map((s, k) => (
          <tr key={k} className={r.use[k] > 1e-9 ? "" : "dim"}>
            <td><span className="name"><Icon name={s} size={26} />{n(s)}</span></td>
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
  const t = useT();
  const lines = [[t("sum.fees"), "yang"], [t("sum.gaya"), "gaya"], [t("sum.materials"), "mat"], [t("sum.scrolls"), "scroll"]];
  return (
    <table id="split">
      <thead><tr><th></th><th className="num">{t("calc.nofail")}</th><th className="num">{t("calc.avgYours")}</th></tr></thead>
      <tbody>
        {lines.map(([label, key]) => (
          <tr key={key}><td>{label}</td><td className="num"><Yang n={T.nofail[key]} /></td><td className="num"><Yang n={T.avg[key]} /></td></tr>
        ))}
        <tr><td><b>{t("common.total")}</b></td><td className="num"><b><Yang n={T.nofail.total} /></b></td><td className="num"><b><Yang n={T.avg.total} /></b></td></tr>
      </tbody>
    </table>
  );
}
