import CommitInput from "./CommitInput.jsx";
import { parseNum } from "../lib/format.js";
import { useApp } from "../store/useApp.js";
import { useT, useName } from "../i18n/index.jsx";

// The "You have" box for one item. The amount is saved in this browser by item name and shared by every tab.
// A ✓ shows when it covers everything needed.
export default function HaveInput({ name, done }) {
  const t = useT();
  const nm = useName();
  const value = useApp(s => s.settings.have[name]);
  const onCommit = text => {
    const v = parseNum(text);
    useApp.getState().update(st => { if (v === null || !(v > 0)) delete st.have[name]; else st.have[name] = Math.floor(v); });
  };
  return (
    <span className="havebox">
      {done && <span className="tick" aria-hidden="true">✓</span>}
      <CommitInput className="have" inputMode="numeric" placeholder="0" value={value || ""}
        onCommit={onCommit} aria-label={t("bill.haveAria", { name: nm(name) })} />
    </span>
  );
}

// Forgets the amounts for the given item names.
export const clearHave = names => useApp.getState().update(st => { for (const n of names) delete st.have[n]; });
