// Saved tries of the Bad luck tab: kept in this browser only, under their own key (never sent to the database).
// A saved try: { id, name, savedAt, item, sel: { frm, to, evo }, fails: { item name: { level: { f, won } } }, result }.
// result is what the verdict said on the day it was saved: { word, U, L, tries, avgTries, paid, avgCost }.

export const SAVES_KEY = "vz-luck-saves";
export const MAX_SAVES = 50;

const num = v => (typeof v === "number" && isFinite(v) ? v : null);

// One saved try made safe: broken parts dropped. Returns null when nothing usable is left.
export function cleanSave(o) {
  if (!o || typeof o !== "object" || typeof o.item !== "string" || !o.item) return null;
  const sel = o.sel && typeof o.sel === "object" ? o.sel : {};
  const lv = v => (Number.isInteger(v) && v >= 0 ? v : 0);
  const fails = {};
  if (o.fails && typeof o.fails === "object") {
    for (const name in o.fails) {
      const per = o.fails[name];
      if (!per || typeof per !== "object") continue;
      for (const level in per) {
        const e = per[level], j = Number(level);
        if (!Number.isInteger(j) || j < 0 || !e || typeof e !== "object" || !Array.isArray(e.f)) continue;
        const f = [0, 1, 2, 3, 4].map(k => { const v = Math.floor(+e.f[k]); return v > 0 ? v : 0; });
        const won = Number.isInteger(e.won) && e.won >= 0 && e.won < 5 ? e.won : undefined;
        if (!f.some(v => v > 0) && won === undefined) continue;
        (fails[name] = fails[name] || {})[j] = won === undefined ? { f } : { f, won };
      }
    }
  }
  const r = o.result && typeof o.result === "object" ? o.result : {};
  const result = {};
  for (const k of ["U", "L", "tries", "avgTries", "paid", "avgCost"]) if (num(r[k]) !== null) result[k] = r[k];
  if (typeof r.word === "string") result.word = r.word;
  return {
    id: typeof o.id === "string" && o.id ? o.id : newId(),
    name: typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 120) : o.item,
    savedAt: typeof o.savedAt === "string" && !isNaN(Date.parse(o.savedAt)) ? o.savedAt : new Date(0).toISOString(),
    item: o.item,
    sel: { frm: lv(sel.frm), to: lv(sel.to), evo: lv(sel.evo) },
    fails,
    result,
  };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// A new saved try from what is on the page.
export function makeSave(name, item, sel, fails, result, now = new Date()) {
  return cleanSave({ id: newId(), name, savedAt: now.toISOString(), item, sel, fails, result });
}

// The saved tries, newest first. `store` is localStorage on the page (a stand-in in the checks).
export function readSaves(store) {
  try {
    const list = JSON.parse((store || localStorage).getItem(SAVES_KEY) || "[]");
    if (!Array.isArray(list)) return [];
    return list.map(cleanSave).filter(Boolean).sort((a, b) => (a.savedAt < b.savedAt ? 1 : a.savedAt > b.savedAt ? -1 : 0));
  } catch (e) {
    return [];
  }
}

export function writeSaves(list, store) {
  try { (store || localStorage).setItem(SAVES_KEY, JSON.stringify(list)); return true; } catch (e) { return false; }
}

// The list with `save` added at the front. When that makes more than MAX_SAVES, the oldest ones are dropped;
// `dropped` says which, so the page can ask first.
export function addSave(list, save) {
  const all = [save, ...list.filter(s => s.id !== save.id)];
  return { list: all.slice(0, MAX_SAVES), dropped: all.slice(MAX_SAVES) };
}
