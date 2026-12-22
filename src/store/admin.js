// The Admin tab's draft: changes an admin is preparing to rules, recipes, game data, items and "fails until
// guaranteed" numbers. Nothing reaches the database until they press Publish. The draft is kept in this browser
// (so a reload does not lose it) and has undo and redo.
//
// The draft only holds what differs from what the database holds now (useApp's `published`):
//   rules, recipes, extra,  the whole section, when it was changed
//   crafts (crafting items)
//   items                 { name: item data } for the items that were changed
//   pity                    { item: { level: fails } } for the numbers that were changed (0 removes one)
// A change that ends up equal to the published value drops out of the draft again.
import { create } from "zustand";
import { useApp } from "./useApp.js";
import { clone } from "./settings.js";
import { DB_ON, dbUpsert, dbDelete } from "../lib/supabase.js";
import { dbKeys } from "../lib/keyOrder.js";

const KEY = "vz-admin-draft";
const HISTORY = 100;
// the sections kept whole in the draft, each saved as one row of vz_settings
export const WHOLE = ["rules", "recipes", "extra", "crafts"];
const empty = () => ({ items: {}, pity: {} });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || "null");
    if (d && typeof d === "object") return { ...empty(), ...d, items: d.items || {}, pity: d.pity || {} };
  } catch (e) {}
  return empty();
}

// What the database holds for a section, or null before it has loaded.
export const pub = () => useApp.getState().published;

// The value an admin sees: the draft's when there is one, otherwise the published one.
export function current(draft, published, section) {
  if (!published) return null;
  if (section === "items") return name => (draft.items[name] || (published.items[name] && published.items[name].data));
  if (section === "pity") return (item, level) => {
    const d = draft.pity[item];
    if (d && level in d) return d[level];
    return (published.pity[item] || {})[level] || 0;
  };
  return draft[section] !== undefined ? draft[section] : published[section];
}

// Removes from the draft everything that is equal to the published value.
function tidy(draft, published) {
  const d = { ...draft, items: { ...draft.items }, pity: {} };
  for (const s of WHOLE) if (d[s] !== undefined && same(d[s], published[s])) delete d[s];
  for (const n in d.items) if (published.items[n] && same(d.items[n], published.items[n].data)) delete d.items[n];
  for (const item in draft.pity) {
    for (const level in draft.pity[item]) {
      const n = draft.pity[item][level], was = (published.pity[item] || {})[level] || 0;
      if (n !== was) (d.pity[item] = d.pity[item] || {})[level] = n;
    }
  }
  return d;
}

// How many separate things are changed: a section, an item or a guarantee number each count once.
export function countChanges(draft) {
  let n = 0;
  for (const s of WHOLE) if (draft[s] !== undefined) n++;
  n += Object.keys(draft.items).length;
  for (const item in draft.pity) n += Object.keys(draft.pity[item]).length;
  return n;
}

// Every changed value, as { section, path: [...keys], from, to }, for the review list.
export function diffList(draft, published) {
  const out = [];
  const walk = (section, path, a, b) => {
    if (same(a, b)) return;
    const isObj = v => v && typeof v === "object";
    if (isObj(a) && isObj(b) && Array.isArray(a) === Array.isArray(b)) {
      // the parts of extra already have an order of their own (see baseData in rows.js)
      const keys = new Set([...(section === "extra" && !path.length ? Object.keys(a) : dbKeys(a)), ...Object.keys(b)]);
      for (const k of keys) walk(section, path.concat(k), a[k], b[k]);
    } else out.push({ section, path, from: a, to: b });
  };
  if (!published) return out;
  for (const s of WHOLE) if (draft[s] !== undefined) walk(s, [], published[s], draft[s]);
  for (const n in draft.items) walk("items", [n], published.items[n] && published.items[n].data, draft.items[n]);
  for (const item in draft.pity) for (const level in draft.pity[item])
    out.push({ section: "pity", path: [item, level], from: (published.pity[item] || {})[level] || 0, to: draft.pity[item][level] });
  return out;
}

export const useAdmin = create((set, get) => {
  // Every change goes through here: it records the old draft for undo and keeps the draft tidy.
  function commit(fn) {
    const published = pub();
    if (!published) return;
    const before = get().draft;
    const next = tidy(fn(clone(before), published), published);
    if (same(next, before)) return;
    set(s => ({ draft: next, past: s.past.concat([before]).slice(-HISTORY), future: [] }));
  }

  return {
    draft: readDraft(),
    past: [],
    future: [],
    publishing: false,
    note: null,   // { key, vars, bad }

    // Change rules, recipes or extra: fn gets a copy of the current value and changes it in place.
    edit(section, fn) {
      commit((d, p) => { const v = clone(d[section] !== undefined ? d[section] : p[section]); fn(v); d[section] = v; return d; });
    },
    editItem(name, fn) {
      commit((d, p) => {
        const base = d.items[name] || (p.items[name] && p.items[name].data);
        if (!base) return d;
        const v = clone(base); fn(v); d.items[name] = v; return d;
      });
    },
    setPity(item, level, n) {
      commit(d => { (d.pity[item] = d.pity[item] || {})[level] = n; return d; });
    },
    // Several numbers in one change (one undo step): entries are [item, level, fails].
    setPityMany(entries) {
      commit(d => { for (const [item, level, n] of entries) (d.pity[item] = d.pity[item] || {})[level] = n; return d; });
    },
    // Puts one section, item or guarantee number back to what the database holds.
    revert(section, key, level) {
      commit(d => {
        if (section === "items") delete d.items[key];
        else if (section === "pity") { if (level === undefined) delete d.pity[key]; else if (d.pity[key]) delete d.pity[key][level]; }
        else delete d[section];
        return d;
      });
    },
    discardAll() { commit(() => empty()); },
    undo() {
      const { past, draft, future } = get();
      if (!past.length) return;
      set({ draft: past[past.length - 1], past: past.slice(0, -1), future: [draft].concat(future).slice(0, HISTORY) });
    },
    redo() {
      const { past, draft, future } = get();
      if (!future.length) return;
      set({ draft: future[0], future: future.slice(1), past: past.concat([draft]).slice(-HISTORY) });
    },

    // Sends the draft to the database. Each part leaves the draft once it is saved, so after a failure only
    // what is still unsaved stays in the draft (and Publish sends just that).
    async publish() {
      const app = useApp.getState();
      const published = app.published;
      if (!DB_ON || !app.db.admin || get().publishing || !published) return;
      const draft = get().draft;
      if (!countChanges(draft)) return;
      set({ publishing: true, note: { key: "adm.note.publishing" } });
      const done = fn => set(s => ({ draft: fn(clone(s.draft)), past: [], future: [] }));
      try {
        const session = await useApp.getState().getSession();
        const rows = [];
        if (draft.rules !== undefined) rows.push({ key: "rules", value: draft.rules });
        if (draft.recipes !== undefined) rows.push({ key: "recipes", value: draft.recipes });
        if (draft.extra !== undefined) rows.push({ key: "extra", value: draft.extra });
        if (draft.crafts !== undefined) rows.push({ key: "crafts", value: draft.crafts });
        if (rows.length) {
          await dbUpsert("vz_settings", rows, "key", session);
          done(d => { for (const r of rows) delete d[r.key]; return d; });
        }
        const names = Object.keys(draft.items);
        if (names.length) {
          await dbUpsert("vz_items", names.map(n => ({ name: n, sort: published.items[n] ? published.items[n].sort : 0, data: draft.items[n] })), "name", session);
          done(d => { for (const n of names) delete d.items[n]; return d; });
        }
        for (const item of Object.keys(draft.pity)) {
          for (const [level, n] of Object.entries(draft.pity[item])) {
            if (n >= 1) await dbUpsert("vz_pity", [{ item, level: +level, fails: n }], "item,level", session);
            else {
              const gone = await dbDelete("vz_pity?item=eq." + encodeURIComponent(item) + "&level=eq." + level + "&select=item,level", session);
              if (!gone.length) throw new Error("the number for " + item + " +" + level + " was not removed");
            }
            done(d => { if (d.pity[item]) { delete d.pity[item][level]; if (!Object.keys(d.pity[item]).length) delete d.pity[item]; } return d; });
          }
        }
        await useApp.getState().loadShared();
        set({ publishing: false, note: { key: "adm.note.published", vars: { count: countChanges(draft) } } });
      } catch (e) {
        await useApp.getState().loadShared().catch(() => {});
        set({ publishing: false, note: { key: "adm.note.failed", vars: { error: e.message }, bad: true } });
      }
    },
    clearNote() { set({ note: null }); },
  };
});

// Keep the draft in this browser.
useAdmin.subscribe((state, before) => {
  if (state.draft === before.draft) return;
  try {
    if (countChanges(state.draft)) localStorage.setItem(KEY, JSON.stringify(state.draft));
    else localStorage.removeItem(KEY);
  } catch (e) {}
});
