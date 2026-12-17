import { useApp } from "../../store/useApp.js";
import { parseNum, short } from "../../lib/format.js";
import { nobleRamp } from "../../lib/logic.js";
import CommitInput from "../../components/CommitInput.jsx";
import { useT } from "../../i18n/index.jsx";

// Reads a typed rule value. kind is "yang" (shorthand allowed), "int" or "pct" (typed as a whole percent).
// Returns undefined when the entry is not usable, so the old value stays.
function readRule(kind, text) {
  let n = kind === "yang" ? parseNum(text) || 0 : +text;
  if (!isFinite(n) || n < 0) return undefined;
  return kind === "pct" ? n / 100 : n;
}

function RuleInput({ id, rule, kind, value, label, ...rest }) {
  const commit = text => {
    const n = readRule(kind, text);
    if (n !== undefined) useApp.getState().setRule(rule, n);
  };
  return <label htmlFor={id}>{label}<CommitInput className="fld" id={id} value={value} onCommit={commit} {...rest} /></label>;
}

export default function Rules() {
  const t = useT();
  const R = useApp(s => s.settings.rules);
  const thr = useApp(s => s.settings.thr);
  const { setRule } = useApp.getState();
  return (
    <div className="rules" id="rules">
      <RuleInput id="rule-bless" rule="bless" kind="yang" value={R.bless ? short(R.bless) : 0} label={t("rule.bless")} />
      <RuleInput id="rule-warmax" rule="warMax" kind="int" type="number" min="0" value={R.warMax} label={t("rule.warMax")} />
      <RuleInput id="rule-warp" rule="warP" kind="pct" type="number" min="1" max="100" value={Math.round(R.warP * 100)} label={t("rule.warP")} />
      <RuleInput id="rule-hb" rule="hb" kind="pct" type="number" min="0" max="100" value={Math.round(R.hb * 100)} label={t("rule.hb")} />
      <RuleInput id="rule-noble" rule="nobleMax" kind="int" type="number" min="0" value={R.nobleMax} label={t("rule.noble")} />
      <RuleInput id="rule-noble-ramp" rule="nobleRamp" kind="pct" type="number" min="0" max="100" step="any" value={Math.round(nobleRamp(R) * 1000) / 10} label={t("rule.nobleRamp")} />
      <label htmlFor="rule-magic">{t("rule.magic")}
        <select className="fld" id="rule-magic" value={R.magicPity ? "1" : "0"} onChange={e => setRule("magicPity", e.target.value === "1")}>
          <option value="1">{t("common.yes")}</option>
          <option value="0">{t("common.no")}</option>
        </select>
      </label>
      <RuleInput id="rule-thr" rule="thr" kind="pct" type="number" min="0" value={Math.round(thr * 100)} label={t("rule.thr")} />
    </div>
  );
}
