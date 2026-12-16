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
export default function Totals({ totals: T, noRange }) {
  const t = useT();
  const diff = T.avg.total - T.best;
  return (
    <section aria-label={t("calc.totalCost")}>
      <div className="tiles" id="tiles">
        <Tile label={t("calc.nofail")} value={T.nofail.total} />
        <Tile label={t("calc.avgYours")} value={T.avg.total} main />
        <Tile label={t("calc.avgBest")} value={T.best} />
        <Tile label={t("calc.maxYours")} value={T.max} noLimit={t("calc.noGuarantee")} />
      </div>
      <p className={"verdict " + (diff > 0.5 ? "off" : "ok")} id="verdict" style={{ margin: "10px 2px 0" }}>
        {noRange ? "" : diff > 0.5 ? t("calc.verdictOff", { full: full(diff), short: short(diff) }) : t("calc.verdictOk")}
      </p>
    </section>
  );
}
