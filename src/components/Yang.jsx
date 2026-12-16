import { full, short } from "../lib/format.js";

// An amount of Yang in shorthand (13.9kkk), with the full number on hover.
export default function Yang({ n }) {
  return <span title={full(n) + " Yang"}>{short(n)}</span>;
}
