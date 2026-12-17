import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { qty, short } from "../../lib/format.js";
import HaveInput, { clearHave } from "../../components/HaveInput.jsx";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT } from "../../i18n/index.jsx";
import { AgeTag, StaleNote } from "../../components/Freshness.jsx";
import { useName } from "../../i18n/index.jsx";

// Materials for the chosen range, without and with the average number of fails, and what the user already has.
// The cost is for what is still missing on average.
export function MaterialsTable({ result: r }) {
  const t = useT();
  const n = useName();
  const mats = useApp(s => s.data.allm);
  const prices = useApp(s => s.settings.prices);
  const have = useApp(s => s.settings.have);
  const keys = Object.keys(r.need).map(Number).filter(k => r.need[k].q > 0 || r.need[k].avg > 1e-9).sort((a, b) => n(mats[a]).localeCompare(n(mats[b])));
  const names = keys.map(k => mats[k]);
  const anyHave = names.some(m => +have[m] > 0);
  // the prices this plan still pays for: materials not fully covered by what the user has, and Gaya when it is used
  const paid = keys.filter(k => r.need[k].avg - Math.min(+have[mats[k]] || 0, r.need[k].avg) > 1e-9).map(k => mats[k]);
  if (r.totals && r.totals.avg.gaya > 0) paid.push("Gaya");
  return (
    <>
      <StaleNote names={paid} style={{ margin: "0 14px 8px" }} />
      <table id="need">
        <thead><tr><th>{t("sum.material")}</th><th className="num">{t("calc.nofail")}</th><th className="num">{t("sum.average")}</th><th className="num" title={t("bill.haveHelp")}>{t("bill.have")}</th><th className="num">{t("sum.avgCost")}</th></tr></thead>
        <tbody>
          {keys.map(k => {
            const m = mats[k], p = +prices[m] || 0, e = r.need[k];
            const h = Math.min(+have[m] || 0, e.avg), left = e.avg - h, done = left < 1e-9;
            return (
              <tr key={k} className={done ? "got" : ""}>
                <td><span className="name"><Icon name={m} size={26} />{n(m)}</span></td>
                <td className="num">{qty(e.q)}</td>
                <td className="num">{h > 0 && !done ? <>{qty(left)}<span className="sub">{t("bill.ofNeed", { n: qty(e.avg) })}</span></> : qty(e.avg)}</td>
                <td className="num"><HaveInput name={m} done={done} /></td>
                <td className="num">
                  {p ? <>{done ? <span className="mute">—</span> : <Yang n={left * p} />}<span className="sub">{t("bill.each", { short: short(p) })}<AgeTag name={m} /></span></>
                    : <a className="miss" href="#prices">{t("common.noPrice")}</a>}
                </td>
              </tr>
            );
          })}
          {!keys.length && <tr><td colSpan={5} className="mute">{t("sum.noMats")}</td></tr>}
        </tbody>
      </table>
      {anyHave && (
        <p className="pad" style={{ margin: 0, textAlign: "right" }}>
          <button type="button" className="linkbtn" onClick={() => clearHave(names)}>{t("bill.clearHave")}</button>
        </p>
      )}
    </>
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

// cover: what the items the user already has take off ({ nofail, avg }), from haveCover.
export function CostBreakdown({ totals: T, cover }) {
  const t = useT();
  const lines = [[t("sum.fees"), "yang"], [t("sum.gaya"), "gaya"], [t("sum.materials"), "mat"], [t("sum.scrolls"), "scroll"]];
  return (
    <table id="split">
      <thead><tr><th></th><th className="num">{t("calc.nofail")}</th><th className="num">{t("calc.avgYours")}</th></tr></thead>
      <tbody>
        {lines.map(([label, key]) => (
          <tr key={key}><td>{label}</td><td className="num"><Yang n={T.nofail[key]} /></td><td className="num"><Yang n={T.avg[key]} /></td></tr>
        ))}
        {cover.avg > 0.5 && (
          <tr className="haverow"><td>{t("sum.have")}</td><td className="num">−<Yang n={cover.nofail} /></td><td className="num">−<Yang n={cover.avg} /></td></tr>
        )}
        <tr><td><b>{t("common.total")}</b></td><td className="num"><b><Yang n={T.nofail.total - cover.nofail} /></b></td><td className="num"><b><Yang n={T.avg.total - cover.avg} /></b></td></tr>
      </tbody>
    </table>
  );
}
