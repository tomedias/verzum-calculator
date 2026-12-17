// The small editing controls of the Admin tab. Every control gets the value now (`value`) and the value the
// database holds (`was`): when they differ the control is marked as changed and offers a button to put it back.
import { useState } from "react";
import { parseNum, short, full } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT } from "../../i18n/index.jsx";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The ↺ button that puts a value back to what the database holds.
export function Revert({ value, was, onRevert }) {
  const t = useT();
  if (was === undefined || same(value, was)) return null;
  return <button type="button" className="adm-rev" title={t("adm.revertTo", { value: show(was) })} aria-label={t("adm.revert")} onClick={onRevert}>↺</button>;
}
const show = v => (typeof v === "number" ? full(v) : typeof v === "boolean" ? (v ? "✓" : "✗") : Array.isArray(v) ? v.length + "…" : String(v ?? "–"));

// A number box. kind: "int" (whole numbers), "num", "yang" (shorthand like 7.5kk allowed) or "pct" (a share
// from 0 to 1, typed and shown as a percent). Arrow keys and the − + buttons step it (Shift: ten steps).
export function NumField({ value, was, onChange, kind = "num", min = 0, max, label, id, wide }) {
  const t = useT();
  const toText = v => (v === undefined || v === null ? "" : kind === "yang" ? short(v) : kind === "pct" ? String(+(v * 100).toFixed(2)) : String(v));
  const [text, setText] = useState(toText(value));
  const [seen, setSeen] = useState(value);
  const [bad, setBad] = useState(false);
  if (!same(seen, value)) { setSeen(value); setText(toText(value)); setBad(false); }

  const clamp = n => Math.min(max === undefined ? Infinity : max, Math.max(min, n));
  const read = s => {
    let n = kind === "yang" ? parseNum(s) : Number(String(s).replace(",", "."));
    if (n === null || !isFinite(n)) return undefined;
    if (kind === "pct") n = n / 100;
    if (kind === "int") n = Math.round(n);
    return clamp(n);
  };
  const commit = () => {
    const n = read(text);
    if (n === undefined) { setBad(true); return; }
    setBad(false);
    if (n !== value) onChange(n); else setText(toText(value));
  };
  const unit = kind === "pct" ? 0.01 : kind === "yang" ? stepFor(value) : 1;
  const step = (dir, big) => onChange(clamp(round((+value || 0) + dir * unit * (big ? 10 : 1))));
  const changed = was !== undefined && !same(value, was);
  return (
    <span className={"adm-num" + (changed ? " changed" : "") + (bad ? " bad" : "") + (wide ? " wide" : "")}>
      <button type="button" tabIndex={-1} aria-label={t("adm.decrease")} onClick={e => step(-1, e.shiftKey)}>−</button>
      <input id={id} aria-label={label} inputMode="decimal" value={text} title={bad ? t("adm.badNumber") : changed ? t("adm.was", { value: show(was) }) : undefined}
        onChange={e => setText(e.target.value)} onBlur={commit}
        onKeyDown={e => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); step(e.key === "ArrowUp" ? 1 : -1, e.shiftKey); }
          else if (e.key === "Escape") { setText(toText(value)); setBad(false); }
        }} />
      {kind === "pct" && <i>%</i>}
      <button type="button" tabIndex={-1} aria-label={t("adm.increase")} onClick={e => step(1, e.shiftKey)}>+</button>
      <Revert value={value} was={was} onRevert={() => onChange(was)} />
    </span>
  );
}
// A Yang amount steps by half of its leading power of ten: 7.5kk steps by 500k, 250k by 50k.
const stepFor = v => { const a = Math.abs(+v || 0); return a < 10 ? 1 : Math.pow(10, Math.floor(Math.log10(a))) / 2; };
const round = n => Math.round(n * 1e6) / 1e6;

export function TextField({ value, was, onChange, label, id, list, placeholder }) {
  const [text, setText] = useState(value ?? "");
  const [seen, setSeen] = useState(value);
  if (seen !== value) { setSeen(value); setText(value ?? ""); }
  const changed = was !== undefined && value !== was;
  return (
    <span className={"adm-text" + (changed ? " changed" : "")}>
      <input id={id} aria-label={label} list={list} placeholder={placeholder} value={text} onChange={e => setText(e.target.value)}
        onBlur={() => { if (text !== (value ?? "")) onChange(text); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setText(value ?? ""); }} />
      <Revert value={value} was={was} onRevert={() => onChange(was)} />
    </span>
  );
}

export function BoolField({ value, was, onChange, label, id }) {
  const changed = was !== undefined && value !== was;
  return (
    <span className={"adm-bool" + (changed ? " changed" : "")}>
      <button type="button" id={id} role="switch" aria-checked={!!value} aria-label={label} className={"adm-switch" + (value ? " on" : "")} onClick={() => onChange(!value)}><span /></button>
      <Revert value={value} was={was} onRevert={() => onChange(was)} />
    </span>
  );
}

// A labelled row: the label on the left, the control on the right.
export function Row({ label, hint, children }) {
  return (
    <div className="adm-row">
      <span className="adm-label">{label}{hint && <small>{hint}</small>}</span>
      <span className="adm-ctl">{children}</span>
    </div>
  );
}

// A list of ingredients, [[name, quantity], ...]. Rows can be renamed (with suggestions from every known
// material), changed, moved and removed, and new rows added. `px` gives the price of one piece, for the cost.
export function Ingredients({ items, was, onChange, px, compact, idBase }) {
  const t = useT();
  const list = items || [];
  const set = (i, row) => onChange(list.map((r, k) => (k === i ? row : r)));
  const move = (i, d) => { const l = list.slice(); const [r] = l.splice(i, 1); l.splice(i + d, 0, r); onChange(l); };
  const wasRow = i => (Array.isArray(was) ? was[i] : undefined);
  const cost = px ? list.reduce((s, [n, q]) => s + q * px(n), 0) : null;
  return (
    <div className={"adm-ings" + (compact ? " compact" : "") + (was !== undefined && !same(list, was) ? " changed" : "")}>
      {list.map(([name, q], i) => {
        const w = wasRow(i);
        return (
          <div className="adm-ing" key={i}>
            {name !== "Yang" ? <Icon name={name} size={24} /> : <span className="adm-yang">¥</span>}
            <TextField id={idBase && `${idBase}-n${i}`} label={t("adm.ingredient")} list="adm-mats" value={name} was={w && w[0]} onChange={v => v.trim() && set(i, [v.trim(), q])} />
            <NumField id={idBase && `${idBase}-q${i}`} label={t("adm.quantity")} kind={name === "Yang" ? "yang" : "num"} value={q} was={w && w[1]} onChange={v => set(i, [name, v])} />
            <span className="adm-tools">
              <button type="button" disabled={i === 0} aria-label={t("adm.up")} title={t("adm.up")} onClick={() => move(i, -1)}>↑</button>
              <button type="button" disabled={i === list.length - 1} aria-label={t("adm.down")} title={t("adm.down")} onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="adm-del" aria-label={t("adm.remove")} title={t("adm.remove")} onClick={() => onChange(list.filter((_, k) => k !== i))}>×</button>
            </span>
          </div>
        );
      })}
      <div className="adm-ing-foot">
        <button type="button" className="adm-add" onClick={() => onChange(list.concat([[list.length ? list[list.length - 1][0] : "Gaya", 1]]))}>+ {t("adm.addIngredient")}</button>
        {cost !== null && <span className="mute">= <Yang n={cost} /> Yang</span>}
      </div>
    </div>
  );
}

// A thin row of buttons for a card in a list: move, copy, remove.
export function CardTools({ index, count, onMove, onCopy, onRemove, minCount = 0 }) {
  const t = useT();
  return (
    <span className="adm-tools">
      {onMove && <button type="button" disabled={index === 0} title={t("adm.up")} aria-label={t("adm.up")} onClick={() => onMove(-1)}>↑</button>}
      {onMove && <button type="button" disabled={index === count - 1} title={t("adm.down")} aria-label={t("adm.down")} onClick={() => onMove(1)}>↓</button>}
      {onCopy && <button type="button" title={t("adm.copy")} aria-label={t("adm.copy")} onClick={onCopy}>⧉</button>}
      {onRemove && <button type="button" className="adm-del" disabled={count <= minCount} title={t("adm.remove")} aria-label={t("adm.remove")} onClick={onRemove}>×</button>}
    </span>
  );
}

// Moves item i of a list by d places, in place.
export function moveIn(list, i, d) { const [r] = list.splice(i, 1); list.splice(i + d, 0, r); }
