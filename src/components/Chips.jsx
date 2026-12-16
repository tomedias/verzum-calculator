import Icon from "./Icon.jsx";
import { qty, short } from "../lib/format.js";
import { useT } from "../i18n/index.jsx";
import { useName } from "../i18n/index.jsx";

// A row of "3× Ruby" chips. items is [[name, quantity], ...]; a "Yang" entry is shown as an amount.
export default function Chips({ items }) {
  const t = useT();
  const n = useName();
  if (!items.length) return <span className="mute">{t("common.none")}</span>;
  return (
    <div className="mats">
      {items.map(([name, q], i) =>
        name === "Yang"
          ? <span key={i}>{short(q)} Yang</span>
          : <span key={i}><Icon name={name} size={24} />{qty(q)}× {n(name)}</span>
      )}
    </div>
  );
}
