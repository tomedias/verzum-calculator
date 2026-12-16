import { useApp } from "../../store/useApp.js";
import { parseNum, short } from "../../lib/format.js";
import CommitInput from "../../components/CommitInput.jsx";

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
  const R = useApp(s => s.settings.rules);
  const thr = useApp(s => s.settings.thr);
  const { setRule } = useApp.getState();
  return (
    <div className="rules" id="rules">
      <RuleInput id="rule-bless" rule="bless" kind="yang" value={R.bless ? short(R.bless) : 0} label="Blessing Scroll price (Yang)" />
      <RuleInput id="rule-warmax" rule="warMax" kind="int" type="number" min="0" value={R.warMax} label="Scroll of War works on upgrades up to +" />
      <RuleInput id="rule-warp" rule="warP" kind="pct" type="number" min="1" max="100" value={Math.round(R.warP * 100)} label="Scroll of War success chance (%)" />
      <RuleInput id="rule-hb" rule="hb" kind="pct" type="number" min="0" max="100" value={Math.round(R.hb * 100)} label="Blacksmith Handbook extra chance (%, added to the normal chance)" />
      <RuleInput id="rule-noble" rule="nobleMax" kind="int" type="number" min="0" value={R.nobleMax} label="Noble Scroll works on items up to required level" />
      <label htmlFor="rule-magic">Fails until guaranteed also builds up with Magic Stone
        <select className="fld" id="rule-magic" value={R.magicPity ? "1" : "0"} onChange={e => setRule("magicPity", e.target.value === "1")}>
          <option value="1">Yes</option>
          <option value="0">No</option>
        </select>
      </label>
      <RuleInput id="rule-thr" rule="thr" kind="pct" type="number" min="0" value={Math.round(thr * 100)} label="Orange warning when my scroll costs this much more than the best (%)" />
    </div>
  );
}
