import { full, short } from "../../lib/format.js";
import { useT } from "../../i18n/index.jsx";

function Tile({ label, value, main, noLimit }) {
  const t = useT();
  return (
    <div className={"tile" + (main ? " main" : "")}>
      <div className="k">{label}</div>
      <div className="v">{value === null ? t("common.noLimit") : short(value)}</div>
      <div className="f">{value === null ? noLimit : full(value) + " Yang"}</div>
    </div>
  );
}

// The four headline numbers and the one-line verdict under them.
// cover: what the items the user already has take off each number (haveCover); each tile shows what is left to pay.
export default function Totals({ totals: T, cover, noRange }) {
  const t = useT();
  const avg = T.avg.total - cover.avg, best = T.best - cover.best;
  const diff = avg - best;
  return (
    <section aria-label={t("calc.totalCost")}>
      <div className="tiles" id="tiles">
        <Tile label={t("calc.nofail")} value={T.nofail.total - cover.nofail} />
        <Tile label={t("calc.avgYours")} value={avg} main />
        <Tile label={t("calc.avgBest")} value={best} />
        <Tile label={t("calc.maxYours")} value={T.max === null ? null : T.max - cover.max} noLimit={t("calc.noGuarantee")} />
      </div>
      {cover.avg > 0.5 && (
        <p className="havesave" style={{ margin: "8px 2px 0" }}>
          {t("calc.haveCovers", { short: short(cover.avg) })} <s>{short(T.avg.total)}</s>
        </p>
      )}
      <p className={"verdict " + (diff > 0.5 ? "off" : "ok")} id="verdict" style={{ margin: "10px 2px 0" }}>
        {noRange ? "" : diff > 0.5 ? t("calc.verdictOff", { full: full(diff), short: short(diff) }) : t("calc.verdictOk")}
      </p>
      {!noRange && <p style={{ margin: "6px 2px 0" }}><a className="linkbtn" href="#unlucky">{t("calc.seeLuck")}</a></p>}
    </section>
  );
}
