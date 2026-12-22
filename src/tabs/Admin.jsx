// The Admin tab (admins only): change recipes, guarantee numbers, rules, items and the other game data.
// Changes collect in a draft (kept in this browser, with undo and redo) until the admin reviews and publishes them.
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../store/useApp.js";
import { useAdmin, countChanges, diffList } from "../store/admin.js";
import { full } from "../lib/format.js";
import { serverDownload } from "../lib/serverFile.js";
import { useT, useName } from "../i18n/index.jsx";
import { ScrollRecipes, CraftedRecipes } from "./admin/Recipes.jsx";
import AdminRules from "./admin/Rules.jsx";
import AdminPity from "./admin/Pity.jsx";
import AdminItems from "./admin/Items.jsx";
import AdminData, { DATA_KEYS } from "./admin/Data.jsx";
import AdminCrafts from "./admin/Crafts.jsx";
import AdminHistory from "./admin/History.jsx";

const CRAFTED = ["crp", "esp", "pbooks", "book"];
const SECTIONS = [
  { id: "recipes", label: "adm.sec.recipes", view: ScrollRecipes },
  { id: "crafted", label: "adm.sec.crafted", view: CraftedRecipes },
  { id: "crafts", label: "adm.sec.crafts", view: AdminCrafts },
  { id: "pity", label: "adm.sec.pity", view: AdminPity },
  { id: "items", label: "adm.sec.items", view: AdminItems },
  { id: "rules", label: "adm.sec.rules", view: AdminRules },
  { id: "history", label: "adm.sec.history", view: AdminHistory },
  ...DATA_KEYS.map(k => ({ id: "data-" + k, label: "adm.part." + k, view: () => <AdminData part={k} />, data: true })),
];

// Which section a changed value belongs to.
const sectionOf = d => (d.section === "extra" ? (CRAFTED.includes(d.path[0]) ? "crafted" : "data-" + d.path[0]) : d.section);

// A changed value as text for the review list.
function showValue(v) {
  if (v === undefined) return "—";
  if (typeof v === "number") return full(v) === String(v) || Number.isInteger(v) ? full(v) : String(+v.toFixed(4));
  if (typeof v === "boolean") return v ? "✓" : "✗";
  if (typeof v === "string") return v || "“”";
  const s = JSON.stringify(v);
  return s.length > 70 ? s.slice(0, 67) + "…" : s;
}

// A changed value's place, in words: "Scroll of War › Recipe A › Citrine Gemstone (quantity)".
function placeOf(d, recipes, crafts, scrolls, n, t) {
  const p = d.path;
  if (d.section === "recipes" && p.length >= 1) {
    const r = recipes[p[0]];
    const parts = [r ? n(scrolls[r.s]) : "#" + p[0]];
    if (p[1] === "opts" && p[2] !== undefined) parts.push(t("scr.recipeN", { letter: "ABCDEFGH"[p[2]] }));
    if (p[3] !== undefined) {
      const ing = r && r.opts[p[2]] && r.opts[p[2]][p[3]];
      parts.push(ing ? n(ing[0]) : t("adm.ingredient") + " " + (+p[3] + 1));
      if (p[4] !== undefined) parts.push(p[4] === 1 || p[4] === "1" ? t("adm.quantity") : t("adm.ingredient"));
    }
    return parts.join(" › ");
  }
  if (d.section === "pity") return n(p[0]) + " › +" + p[1] + " → +" + (+p[1] + 1);
  if (d.section === "crafts") {
    const c = crafts[p[0]];
    return [c ? c.name : "#" + (+p[0] + 1)].concat(p.slice(1).map(String)).join(" › ");
  }
  if (d.section === "items") return [n(p[0])].concat(p.slice(1).map((k, i) => (p[i] === "steps" ? "+" + k : String(k)))).join(" › ");
  return p.map(String).join(" › ");
}

function Review({ onClose }) {
  const t = useT();
  const n = useName();
  const draft = useAdmin(s => s.draft);
  const publishing = useAdmin(s => s.publishing);
  const published = useApp(s => s.published);
  const scrolls = useApp(s => s.data.scrolls);
  const { publish, revert, edit } = useAdmin.getState();
  const diffs = useMemo(() => diffList(draft, published), [draft, published]);
  const recipes = draft.recipes || published.recipes;
  const crafts = draft.crafts || published.crafts;
  const groups = {};
  for (const d of diffs) {
    const key = d.section === "items" || d.section === "pity" ? d.section + ":" + d.path[0] : sectionOf(d);
    (groups[key] = groups[key] || []).push(d);
  }
  const titleOf = key => {
    const [sec, name] = key.split(/:(.*)/);
    if (sec === "items") return t("adm.sec.items") + ": " + n(name);
    if (sec === "pity") return t("adm.sec.pity") + ": " + n(name);
    const s = SECTIONS.find(x => x.id === sec);
    return s ? t(s.label) : sec;
  };
  const revertGroup = key => {
    const [sec, name] = key.split(/:(.*)/);
    if (sec === "items" || sec === "pity") revert(sec, name);
    else if (sec === "rules" || sec === "recipes" || sec === "crafts") revert(sec);
    else {
      const parts = sec === "crafted" ? CRAFTED : [sec.slice(5)];
      edit("extra", x => { for (const k of parts) x[k] = JSON.parse(JSON.stringify(published.extra[k])); });
    }
  };
  useEffect(() => {
    const key = e => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="adm-review-title" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="adm-modal-box">
        <header>
          <h2 id="adm-review-title">{t("adm.reviewTitle")}</h2>
          <button type="button" className="adm-x" aria-label={t("adm.close")} onClick={onClose}>×</button>
        </header>
        {!diffs.length ? <p className="mute">{t("adm.nothing")}</p> : (
          <div className="adm-review">
            {Object.entries(groups).map(([key, list]) => (
              <section key={key}>
                <h3>{titleOf(key)} <span className="mute">({list.length})</span>
                  <button type="button" className="adm-add" onClick={() => revertGroup(key)}>↺ {t("adm.revertGroup")}</button>
                </h3>
                <ul>
                  {list.slice(0, 60).map((d, i) => (
                    <li key={i}>
                      <span className="adm-place">{placeOf(d, recipes, crafts, scrolls, n, t)}</span>
                      <span className="adm-from">{showValue(d.from)}</span>
                      <span className="adm-arrow">→</span>
                      <span className="adm-to">{showValue(d.to)}</span>
                    </li>
                  ))}
                  {list.length > 60 && <li className="mute">{t("adm.more", { count: list.length - 60 })}</li>}
                </ul>
              </section>
            ))}
          </div>
        )}
        <footer>
          <span className="mute">{t("adm.publishHelp")}</span>
          <button type="button" className="btn" onClick={onClose}>{t("adm.keepEditing")}</button>
          <button type="button" className="btn adm-publish" id="adm-publish" disabled={!diffs.length || publishing} onClick={async () => { await publish(); if (!countChanges(useAdmin.getState().draft)) onClose(); }}>
            {publishing ? t("adm.publishing") : t("adm.publishN", { count: countChanges(draft) })}
          </button>
        </footer>
      </div>
    </div>
  );
}

export default function Admin() {
  const t = useT();
  const db = useApp(s => s.db);
  const published = useApp(s => s.published);
  const draft = useAdmin(s => s.draft);
  const past = useAdmin(s => s.past.length);
  const future = useAdmin(s => s.future.length);
  const note = useAdmin(s => s.note);
  const [sec, setSec] = useState("recipes");
  const [review, setReview] = useState(false);
  const [armed, setArmed] = useState(false);
  const [saving, setSaving] = useState(false);       // "Download this server" is at work
  const [saveFailed, setSaveFailed] = useState(false);
  const publishing = useAdmin(s => s.publishing);    // a publish writes in steps: a file made meanwhile would hold half of it
  const { undo, redo, discardAll, clearNote } = useAdmin.getState();
  const data = useApp(s => s.data);

  // Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) undo and redo outside text boxes; Ctrl+S opens the review.
  useEffect(() => {
    const key = e => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      if (k === "s") { e.preventDefault(); setReview(true); }
      else if (!typing && k === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (!typing && (k === "y" || (k === "z" && e.shiftKey))) { e.preventDefault(); redo(); }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [undo, redo]);
  useEffect(() => { if (!armed) return; const id = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(id); }, [armed]);

  const diffs = useMemo(() => (published ? diffList(draft, published) : []), [draft, published]);
  const perSection = useMemo(() => {
    const c = {};
    for (const d of diffs) { const s = sectionOf(d); c[s] = (c[s] || 0) + 1; }
    return c;
  }, [diffs]);

  // every material name the page knows, as suggestions in the ingredient boxes
  const names = useMemo(() => {
    const set = new Set(["Gaya", "Yang", ...data.allm]);
    const walk = v => { if (Array.isArray(v)) { if (v.length === 2 && typeof v[0] === "string" && typeof v[1] === "number") set.add(v[0]); else v.forEach(walk); } else if (v && typeof v === "object") Object.values(v).forEach(walk); };
    if (published) { walk(published.extra); walk(published.recipes); }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [data.allm, published]);

  // The database is the only full copy of the game data, so an admin can save it all to a file. It is read again
  // first, and nothing is saved unless all of it arrived: a file without the guarantee numbers, or without when the
  // prices were saved, would look complete.
  const download = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await useApp.getState().loadShared();
      const { db, rows, data } = useApp.getState();
      if (db.status !== "ok" || db.noPity || db.noPriceDates) { setSaveFailed(true); return; }
      const file = serverDownload(rows, data.site.name);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([file.text], { type: "application/json" }));
      a.download = file.name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);   // at once, some browsers would cancel the download
    } catch (e) {
      console.error("The download could not be made:", e);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // the reload a download starts must not swap the tab for "loading": that would drop what is open in it
  if (!db.on || (db.status === "loading" && !saving) || (db.admin && !published)) return <p className="mute">{t("db.loading")}</p>;
  if (!db.admin) return <div className="adm-locked"><h2>{t("adm.title")}</h2><p className="mute">{t("adm.locked")}</p></div>;

  const count = countChanges(draft);
  const View = SECTIONS.find(s => s.id === sec).view;
  return (
    <div className="adm">
      <datalist id="adm-mats">{names.map(x => <option key={x} value={x} />)}</datalist>
      <div className="adm-bar" id="adm-bar">
        <h2>{t("adm.title")}</h2>
        <span className={"adm-count" + (count ? " on" : "")}>{count ? t("adm.changesN", { count }) : t("adm.noChanges")}</span>
        <button type="button" className="adm-iconbtn" disabled={!past} title={t("adm.undo") + " (Ctrl+Z)"} aria-label={t("adm.undo")} onClick={undo}>↶</button>
        <button type="button" className="adm-iconbtn" disabled={!future} title={t("adm.redo") + " (Ctrl+Y)"} aria-label={t("adm.redo")} onClick={redo}>↷</button>
        {note && <span className="adm-note" style={{ color: note.bad ? "var(--bad)" : note.key === "adm.note.publishing" ? "var(--mute)" : "var(--good)" }} onClick={clearNote}>{t(note.key, note.vars)}</span>}
        {saveFailed && <span role="alert" style={{ color: "var(--bad)", fontSize: 14 }}>{t("adm.downloadFailed")}</span>}
        <span className="adm-bar-end">
          <button type="button" className="btn adm-ghost" id="adm-download" disabled={saving || publishing} onClick={download}>{t("adm.download")}</button>
          <button type="button" className="btn adm-ghost" disabled={!count} onClick={() => { if (armed) { discardAll(); setArmed(false); } else setArmed(true); }}>{armed ? t("adm.discardSure") : t("adm.discard")}</button>
          <button type="button" className="btn adm-publish" id="adm-review" disabled={!count} onClick={() => setReview(true)}>{t("adm.review")} <kbd>Ctrl+S</kbd></button>
        </span>
      </div>
      <p className="mute" style={{ margin: "-8px 0 14px", fontSize: 13 }}>{t("adm.downloadHelp")}</p>
      <div className="adm-body">
        <nav className="adm-nav" aria-label={t("adm.sections")}>
          {SECTIONS.map((s, i) => (
            <div key={s.id}>
              {s.data && !SECTIONS[i - 1].data && <div className="adm-nav-group">{t("adm.sec.data")}</div>}
              <button type="button" className={s.data ? "sub" : ""} aria-current={sec === s.id} onClick={() => setSec(s.id)}>
                <span>{t(s.label)}</span>
                {perSection[s.id] ? <span className="adm-badge">{perSection[s.id]}</span> : null}
              </button>
            </div>
          ))}
        </nav>
        <div className="adm-main" key={sec}>
          <h2 className="adm-sec-title">{t(SECTIONS.find(s => s.id === sec).label)}</h2>
          <View />
        </div>
      </div>
      {review && <Review onClose={() => setReview(false)} />}
    </div>
  );
}
