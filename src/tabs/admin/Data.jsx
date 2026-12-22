// Admin: the rest of the game data (pet, mount, tools, biologist, passives), edited as a tree of fields.
// Lists of [name, quantity] pairs are shown as ingredient lists; lists of entries as cards that can be opened,
// moved, copied and removed.
import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import { priceOf } from "../../lib/bills.js";
import Icon from "../../components/Icon.jsx";
import { dbKeys } from "../../lib/keyOrder.js";
import { useT, useName } from "../../i18n/index.jsx";
import { NumField, TextField, BoolField, Ingredients, CardTools, moveIn } from "./fields.jsx";

// The parts of `extra` this section edits, in order. The crafted recipes have their own section.
export const DATA_KEYS = ["evo", "skills", "skins", "mount", "tools", "biology", "passive", "passives4"];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isPairList = v => Array.isArray(v) && v.length > 0 && v.every(x => Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && typeof x[1] === "number");
const kindFor = (key, v) => (/yang/i.test(key) ? "yang" : key === "p" || key === "chance" || (key === "pchance") ? "pct" : Number.isInteger(v) ? "int" : "num");
const titleOf = (v, i, n) => {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const name = v.name || v.item || v.key || v.value;
    if (name !== undefined) return (v.level !== undefined ? "Lv. " + v.level + " · " : "") + n(String(name));
  }
  return "#" + (i + 1);
};
const iconOf = (v, cells) => (v && typeof v === "object" && !Array.isArray(v) ? [v.icon, v.item, v.name, v.book].find(x => typeof x === "string" && cells[x]) : null);
// a fresh entry for a list: a copy of its last entry
const fresh = list => (list.length ? JSON.parse(JSON.stringify(list[list.length - 1])) : 0);

function Node({ k, value, was, onChange, px, depth, path }) {
  const t = useT();
  const n = useName();
  const id = "adm-d-" + path.join("-");
  if (typeof value === "number") return <NumField id={id} label={k} kind={kindFor(String(k), value)} min={-Infinity} value={value} was={typeof was === "number" ? was : undefined} onChange={onChange} />;
  if (typeof value === "boolean") return <BoolField id={id} label={k} value={value} was={typeof was === "boolean" ? was : undefined} onChange={onChange} />;
  if (typeof value === "string" || value === null) return <TextField id={id} label={k} list="adm-mats" value={value ?? ""} was={typeof was === "string" ? was : undefined} onChange={onChange} />;
  if (isPairList(value) || (Array.isArray(value) && !value.length && /items|levels|offers/.test(String(k)))) {
    return <Ingredients idBase={id} items={value} was={Array.isArray(was) ? was : undefined} onChange={onChange} px={px} />;
  }
  if (Array.isArray(value)) {
    const simple = value.every(x => x === null || typeof x !== "object");
    if (simple) {
      return (
        <div className="adm-simple">
          {value.map((x, i) => (
            <span key={i} className="adm-simple-item">
              <Node k={k} value={x} was={Array.isArray(was) ? was[i] : undefined} px={px} depth={depth + 1} path={path.concat(i)} onChange={v => onChange(value.map((y, j) => (j === i ? v : y)))} />
              <button type="button" className="adm-del" aria-label={t("adm.remove")} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
          <button type="button" className="adm-add" onClick={() => onChange(value.concat([fresh(value)]))}>+</button>
        </div>
      );
    }
    return <CardList value={value} was={Array.isArray(was) ? was : undefined} onChange={onChange} px={px} depth={depth} path={path} n={n} />;
  }
  // an object: one row per field, in the order the database keeps them
  return (
    <div className="adm-fields">
      {dbKeys(value).map(key => (
        <div className="adm-row" key={key}>
          <span className="adm-label">{key}</span>
          <span className="adm-ctl">
            <Node k={key} value={value[key]} was={was && typeof was === "object" ? was[key] : undefined} px={px} depth={depth + 1} path={path.concat(key)} onChange={v => onChange({ ...value, [key]: v })} />
          </span>
        </div>
      ))}
    </div>
  );
}

function CardList({ value, was, onChange, px, depth, path, n }) {
  const t = useT();
  const cells = useApp(s => s.data.icons.cells);
  const [open, setOpen] = useState(() => new Set());
  const toggle = i => setOpen(s => { const x = new Set(s); if (x.has(i)) x.delete(i); else x.add(i); return x; });
  return (
    <div className="adm-cardlist">
      {value.map((v, i) => {
        const w = was && was[i];
        const changed = w === undefined || !same(v, w);
        const ic = iconOf(v, cells);
        return (
          <div className={"adm-node" + (open.has(i) ? " open" : "") + (changed ? " changed" : "")} key={i}>
            <div className="adm-node-head">
              <button type="button" className="adm-node-toggle" aria-expanded={open.has(i)} onClick={() => toggle(i)}>
                <span className="adm-caret">▸</span>{ic && <Icon name={ic} size={22} />}<b>{titleOf(v, i, n)}</b>
                {changed && <span className="adm-dot" title={t("adm.changed")} />}
              </button>
              <CardTools index={i} count={value.length}
                onMove={d => { const l = value.slice(); moveIn(l, i, d); onChange(l); }}
                onCopy={() => { const l = value.slice(); l.splice(i + 1, 0, JSON.parse(JSON.stringify(v))); onChange(l); }}
                onRemove={() => onChange(value.filter((_, j) => j !== i))} />
            </div>
            {open.has(i) && (
              <div className="adm-node-body">
                <Node k={i} value={v} was={w} px={px} depth={depth + 1} path={path.concat(i)} onChange={x => onChange(value.map((y, j) => (j === i ? x : y)))} />
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="adm-add" onClick={() => { onChange(value.concat([fresh(value)])); setOpen(s => new Set(s).add(value.length)); }}>+ {t("adm.addEntry")}</button>
    </div>
  );
}

export default function AdminData({ part }) {
  const t = useT();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const settings = useApp(s => s.settings);
  const { edit } = useAdmin.getState();
  const X = current(draft, published, "extra"), P = published.extra;
  const px = priceOf(settings);
  if (X[part] === undefined) return <p className="mute">{t("adm.noData")}</p>;
  return (
    <section className="adm-card">
      <p className="mute">{t("adm.data." + part + "Help", null, t("adm.dataHelp"))}</p>
      <Node k={part} value={X[part]} was={P[part]} px={px} depth={0} path={[part]} onChange={v => edit("extra", x => { x[part] = v; })} />
    </section>
  );
}
