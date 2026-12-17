// The built-in data and the user's settings: starting values, and reading saved settings back in safely.
import { items as builtInItems } from "../data/items.js";
import { mats, xmats as builtInXmats, defaults as builtIn, extra as builtInExtra } from "../data/defaults.js";

export const clone = o => JSON.parse(JSON.stringify(o));

// Looks items up by name and works out, for every evolved item, which item it evolves from.
export function indexItems(list) {
  const items = list.map(i => ({ ...i, prev: undefined }));
  const byName = Object.fromEntries(items.map(i => [i.n, i]));
  const pred = {};
  for (const i of items) if (i.ev && i.evo) (pred[i.evo] = pred[i.evo] || []).push(i);
  for (const t in pred) if (byName[t]) byName[t].prev = { n: pred[t].map(i => i.n).join(" / "), ev: pred[t][0].ev };
  return { items, byName, cats: [...new Set(items.map(i => i.cat))] };
}

// Everything the page shows that is not a user setting. The shared database can replace it.
// allm is every priced material: item steps refer to materials by their position in it.
// pity is the "fails until guaranteed" numbers, { item: { level: fails } }. None are built in: they only come from the database.
export function initialData() {
  return { ...indexItems(builtInItems), xmats: [...builtInXmats], allm: mats.concat(builtInXmats), extra: builtInExtra, pity: {} };
}

export function defaultSettings(data) {
  const d = clone(builtIn);
  Object.assign(d.prices, d.xprices || {});
  for (const m of data.xmats) if (!(m in d.prices)) d.prices[m] = 0;
  const skills = {}, skins = {};
  data.extra.skills.forEach((_, i) => (skills[i] = [0, 0]));
  data.extra.skins.forEach((_, i) => (skins[i] = [false, false]));
  const M = data.extra.mount, mount = { lv: [1, 1], skills: {} };   // evolutions follow from the levels, so they are not stored
  M.skills.forEach((_, i) => (mount.skills[i] = [0, 0]));
  // Biologist: missions from..to (positions in extra.biology, both included), items already handed in for the first,
  // and whether time removers are used and the biologist event is on. Elixirs are always used: with one a hand-in never fails.
  const bio = { from: 0, to: data.extra.biology.length - 1, done: 0, timer: true, event: false };
  // Crafting: the materials one try takes ([name, quantity]), the Yang fee per try, the success chance and how many to make.
  const craft = { rows: [], yang: 0, chance: 1, count: 1 };
  return {
    v: 1,
    over: {},          // prices changed in this browser only, on top of the shared ones
    localCfg: false,   // true when rules or recipes were changed in this browser only
    overPity: {},      // an admin's unsaved "fails until guaranteed" numbers: { item: { level: fails } }, 0 removes one
    ext: { rod: [0, 9], pick: [0, 9], fish: [0, 0], mine: [0, 0], lead: [0, 0], brave: [0, 0], dragon: [0, 0], champ: [0, 0], pchance: [0.5, 0.5], chance: 0.5, evo: [false, false, false], skills, skins, mount, bio, craft },
    prices: d.prices,
    gaya: d.gaya,
    rules: d.rules,
    recipes: d.recipes,
    own: {},           // the user's own price for a scroll, by scroll number
    have: {},          // how many of each item the user already has, by name (the totals panel subtracts them)
    thr: d.thr,
    sel: d.sel,        // { item, frm, to, evo }
    plans: d.plans,    // per item: { picks: { level: scroll } }
    filt: { cat: "", cls: "", q: "" },
  };
}

// Returns `current` with everything valid from `saved` laid over it. Unknown or broken parts are ignored.
export function mergeSettings(current, saved, data) {
  if (!saved || typeof saved !== "object") return current;
  const state = clone(current), d = defaultSettings(data);
  for (const k of ["gaya", "thr"]) if (isFinite(+saved[k])) state[k] = +saved[k];
  for (const k of ["rules", "own", "sel", "plans", "filt"]) if (saved[k] && typeof saved[k] === "object") state[k] = Object.assign({}, d[k], saved[k]);
  // Only the scroll picks are kept per item. The "fails until guaranteed" numbers used to be stored here as well;
  // they now come from the shared database, so any found in old saved settings are dropped.
  state.plans = Object.fromEntries(Object.entries(state.plans).map(([name, plan]) => [name, { picks: (plan && typeof plan.picks === "object" && plan.picks) || {} }]));
  if (saved.ext && typeof saved.ext === "object") {
    for (const k of ["rod", "pick", "fish", "mine", "lead", "brave", "dragon", "champ", "evo"]) if (Array.isArray(saved.ext[k])) state.ext[k] = saved.ext[k].slice(0, d.ext[k].length);
    if (Array.isArray(saved.ext.pchance)) state.ext.pchance = [0, 1].map(i => (+saved.ext.pchance[i] > 0 && +saved.ext.pchance[i] <= 1 ? +saved.ext.pchance[i] : 0.5));
    if (isFinite(+saved.ext.chance) && +saved.ext.chance > 0) state.ext.chance = +saved.ext.chance;
    for (const k of ["skills", "skins"]) if (saved.ext[k]) for (const i in d.ext[k]) if (Array.isArray(saved.ext[k][i])) state.ext[k][i] = saved.ext[k][i].slice(0, 2);
    const sm = saved.ext.mount, dm = d.ext.mount;
    state.ext.mount = dm;
    if (sm && typeof sm === "object") {
      if (Array.isArray(sm.lv)) dm.lv = [0, 1].map(i => (+sm.lv[i] >= 1 && +sm.lv[i] <= 30 ? Math.floor(+sm.lv[i]) : 1));
      if (sm.skills) for (const i in dm.skills) if (Array.isArray(sm.skills[i])) dm.skills[i] = sm.skills[i].slice(0, 2);
    }
    const sb = saved.ext.bio, db = d.ext.bio, last = db.to;
    state.ext.bio = db;
    if (sb && typeof sb === "object") {
      const pos = v => Math.min(Math.max(Math.floor(+v) || 0, 0), last);
      db.from = pos(sb.from);
      db.to = isFinite(+sb.to) ? pos(sb.to) : last;
      db.done = Math.max(Math.floor(+sb.done) || 0, 0);
      for (const k of ["timer", "event"]) if (typeof sb[k] === "boolean") db[k] = sb[k];
    }
    const sc = saved.ext.craft, dc = d.ext.craft;
    state.ext.craft = dc;
    if (sc && typeof sc === "object") {
      if (Array.isArray(sc.rows)) dc.rows = sc.rows.filter(r => Array.isArray(r) && typeof r[0] === "string" && isFinite(+r[1]) && +r[1] >= 0).map(r => [r[0], +r[1]]);
      if (isFinite(+sc.yang) && +sc.yang >= 0) dc.yang = +sc.yang;
      if (+sc.chance > 0 && +sc.chance <= 1) dc.chance = +sc.chance;
      if (isFinite(+sc.count) && +sc.count >= 0) dc.count = Math.floor(+sc.count);
    }
  }
  if (saved.have && typeof saved.have === "object") for (const k in saved.have) if (+saved.have[k] > 0) state.have[k] = Math.floor(+saved.have[k]);
  if (saved.prices) for (const m of data.allm) if (isFinite(+saved.prices[m])) state.prices[m] = +saved.prices[m];
  if (Array.isArray(saved.recipes) && saved.recipes.length === d.recipes.length) {
    state.recipes = d.recipes.map((r, i) => ({
      s: r.s,
      opts: r.opts.map((o, a) => o.map((x, b) => {
        const q = saved.recipes[i] && saved.recipes[i].opts && saved.recipes[i].opts[a] && saved.recipes[i].opts[a][b];
        return [x[0], q && isFinite(+q[1]) ? +q[1] : x[1]];
      })),
    }));
  }
  if (saved.over && typeof saved.over === "object") {
    state.over = {};
    for (const k in saved.over) if (isFinite(+saved.over[k])) state.over[k] = +saved.over[k];
  }
  state.localCfg = !!saved.localCfg;
  if (saved.overPity && typeof saved.overPity === "object") {
    state.overPity = {};
    for (const item in saved.overPity) {
      const levels = saved.overPity[item];
      if (!levels || typeof levels !== "object") continue;
      for (const l in levels) {
        const n = Number(levels[l]);
        if (Number.isInteger(+l) && +l >= 0 && Number.isInteger(n) && n >= 0) (state.overPity[item] = state.overPity[item] || {})[l] = n;
      }
    }
  }
  if (!data.byName[state.sel.item]) state.sel = d.sel;
  return state;
}
