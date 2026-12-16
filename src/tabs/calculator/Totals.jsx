import { full, short } from "../../lib/format.js";

function Tile({ label, value, main, noLimit }) {
  return (
    <div className={"tile" + (main ? " main" : "")}>
      <div className="k">{label}</div>
      <div className="v">{value === null ? "No limit" : short(value)}</div>
      <div className="f">{value === null ? noLimit : full(value) + " Yang"}</div>
    </div>
  );
}

// The four headline numbers and the one-line verdict under them.
export default function Totals({ totals: T, noRange }) {
  const diff = T.avg.total - T.best;
  return (
    <section aria-label="Total cost">
      <div className="tiles" id="tiles">
        <Tile label="If nothing fails" value={T.nofail.total} />
        <Tile label="Average, your plan" value={T.avg.total} main />
        <Tile label="Average, best plan" value={T.best} />
        <Tile label="Maximum, your plan" value={T.max} noLimit="A step in your plan has no guarantee" />
      </div>
      <p className={"verdict " + (diff > 0.5 ? "off" : "ok")} id="verdict" style={{ margin: "10px 2px 0" }}>
        {noRange ? "" : diff > 0.5 ? `Your plan averages ${full(diff)} Yang (${short(diff)}) more than the best plan.` : "You are on the cheapest plan on average."}
      </p>
    </section>
  );
}
