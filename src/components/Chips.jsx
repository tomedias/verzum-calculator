import Icon from "./Icon.jsx";
import { qty, short } from "../lib/format.js";

// A row of "3× Ruby" chips. items is [[name, quantity], ...]; a "Yang" entry is shown as an amount.
export default function Chips({ items }) {
  if (!items.length) return <span className="mute">None</span>;
  return (
    <div className="mats">
      {items.map(([n, q], i) =>
        n === "Yang"
          ? <span key={i}>{short(q)} Yang</span>
          : <span key={i}><Icon name={n} size={24} />{qty(q)}× {n}</span>
      )}
    </div>
  );
}
