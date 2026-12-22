import { useApp } from "../store/useApp.js";
import { useName } from "../i18n/index.jsx";
import { vnumFor } from "../lib/wikiTip.js";

// One icon cut out of the sprite sheet (its address is in --sheet, see App). Shows an empty box when the name has no icon.
// When the wiki knows the item, hovering it shows the wiki's tooltip (see WikiTip): `level` picks the upgrade
// level of equipment (+0 when left out), `vnum` gives the wiki item number directly, and tip={false} turns it off.
export default function Icon({ name, size = 32, level = 0, vnum, tip = true }) {
  const n = useName();
  const byName = useApp(s => s.data.byName);
  const vnums = useApp(s => s.data.vnums);
  const c = useApp(s => s.data.icons.cells[name]);
  const v = tip ? vnum || vnumFor(name, level, byName, vnums) : 0;
  const dataTip = v ? v : undefined;
  if (!c) return <span className="ico" style={{ "--s": size + "px" }} data-tip={dataTip} />;
  const k = Math.min(size / 32, size / c[2]);
  return (
    <span className="ico" style={{ "--s": size + "px" }} role="img" aria-label={n(name)} title={v ? undefined : n(name)} data-tip={dataTip}>
      <i style={{
        height: c[2],
        backgroundPosition: `-${c[0] * 32}px -${c[1] * 96}px`,
        transform: `translate(-50%,-50%) scale(${k.toFixed(3)})`,
        imageRendering: k > 1 ? "pixelated" : undefined,
      }} />
    </span>
  );
}
