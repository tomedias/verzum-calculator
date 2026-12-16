import { icons } from "../data/icons.js";
import { useName } from "../i18n/index.jsx";

// One icon cut out of the sprite sheet. Shows an empty box when the name has no icon.
export default function Icon({ name, size = 32 }) {
  const n = useName();
  const c = icons[name];
  if (!c) return <span className="ico" style={{ "--s": size + "px" }} />;
  const k = Math.min(size / 32, size / c[2]);
  return (
    <span className="ico" style={{ "--s": size + "px" }} role="img" aria-label={n(name)} title={n(name)}>
      <i style={{
        height: c[2],
        backgroundPosition: `-${c[0] * 32}px -${c[1] * 96}px`,
        transform: `translate(-50%,-50%) scale(${k.toFixed(3)})`,
        imageRendering: k > 1 ? "pixelated" : undefined,
      }} />
    </span>
  );
}
