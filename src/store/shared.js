// Converting between the page's data and the rows kept in the shared database.
import { clone, indexItems } from "./settings.js";
import { pityFromRows } from "../lib/pity.js";
import { priceAgeFrom, freshnessFrom } from "../lib/freshness.js";

export const GAYA_ROW = "Gaya (price of 1 Gaya)";

// An item row's data in the page's shape. idx(name) gives a material's position in allm.
export function itemFromDb(d, idx) {
  const step = x => (x ? [+x.yang || 0, +x.gaya || 0, +x.p > 0 ? +x.p : 1, (x.mats || []).map(m => [idx(m[0]), +m[1] || 0])] : null);
  const steps = (d.steps || []).map(step);
  return { n: d.n, id: d.id || 0, cat: d.cat || "Other", cls: d.cls || "", lv: +d.lv || 0, mx: steps.length, evo: d.evo || null, ev: step(d.ev), steps, noScroll: !!d.noScroll, need: d.need, needLabel: d.needLabel };
}

// Lays the database rows over the current settings and data. Returns the new { settings, data }.
// stampRows: who saved each price, from vz_price_stamps() (editors only; an empty list for everyone else).
export function applyShared(settings, data, priceRows, settingRows, itemRows, pityRows, stampRows) {
  const s = clone(settings);
  const xmats = [...data.xmats], allm = [...data.allm];
  let extra = data.extra;

  // position of a material in allm, adding it when the database knows one the page does not
  const idx = n => {
    let i = allm.indexOf(n);
    if (i < 0) { xmats.push(n); allm.push(n); i = allm.length - 1; if (!(n in s.prices)) s.prices[n] = 0; }
    return i;
  };
  const { recipes, leftOut } = data.damage || { recipes: {}, leftOut: [] };

  for (const r of priceRows) {
    const v = +r.price || 0;
    if (r.name === GAYA_ROW) { if (!("Gaya" in s.over)) s.gaya = v; continue; }
    if (recipes[r.name] || leftOut.includes(r.name)) continue;   // crafted (priced by its recipe) or left out: no row
    if (!allm.includes(r.name)) { xmats.push(r.name); allm.push(r.name); }
    // a price the visitor changed in this browser stays theirs (signed in or not): the shared one never replaces it.
    // It is taken from `over` itself, since a name only these rows bring had no price of its own when the saved
    // settings were read
    s.prices[r.name] = r.name in s.over ? s.over[r.name] : v;
  }
  const cfg = Object.fromEntries(settingRows.map(r => [r.key, r.value]));
  if (!s.localCfg && cfg.rules && cfg.rules.rules) {
    s.rules = Object.assign({}, s.rules, cfg.rules.rules);
    if (isFinite(+cfg.rules.thr)) s.thr = +cfg.rules.thr;
  }
  // recipes cannot be changed on the page, so the database's always win
  if (Array.isArray(cfg.recipes) && cfg.recipes.length) s.recipes = cfg.recipes;
  // the database's copy wins, but anything it does not have yet (such as the mount data) stays as it was
  if (cfg.extra && cfg.extra.skills) extra = { ...data.extra, ...cfg.extra };

  const indexed = indexItems(itemRows.length ? itemRows.map(r => itemFromDb(r.data, idx)) : data.items);
  if (!indexed.byName[s.sel.item]) s.sel = { item: indexed.items[0].n, frm: 0, to: indexed.items[0].mx, evo: false };
  // crafting items the admins added: { id, name, namePt, icon (image address), yang, chance, items: [[name, qty]] }
  const crafts = Array.isArray(cfg.crafts) ? cfg.crafts : [];
  const priceAge = priceAgeFrom(priceRows, stampRows, GAYA_ROW);
  return { settings: s, data: { ...data, ...indexed, xmats, allm, extra, pity: pityFromRows(pityRows), crafts, priceAge, freshness: freshnessFrom(cfg.freshness) } };
}

// What the database holds right now, in the shape the Admin tab edits: the baseline its draft is compared with.
// `data` is the page data after applyShared (its extra already has the database's copy laid over the starting one).
// Items are kept in the database's own shape ({ n, steps: [{ yang, gaya, p, mats: [[name, qty]] }], ... }).
export function makePublished(settingRows, itemRows, pityRows, data) {
  const cfg = Object.fromEntries(settingRows.map(r => [r.key, r.value]));
  const rules = cfg.rules && cfg.rules.rules ? clone(cfg.rules) : { rules: clone(data.defaults.rules), thr: data.defaults.thr };
  const recipes = Array.isArray(cfg.recipes) && cfg.recipes.length ? clone(cfg.recipes) : clone(data.defaults.recipes);
  const items = {}, order = [];
  if (itemRows.length) for (const r of itemRows) { items[r.name] = { sort: +r.sort || 0, data: clone(r.data) }; order.push(r.name); }
  else data.items.forEach((it, i) => { items[it.n] = { sort: i * 10, data: toDbItem(it, data.allm) }; order.push(it.n); });
  return { rules, recipes, extra: clone(data.extra), crafts: clone(data.crafts || []), items, order, pity: pityFromRows(pityRows) };
}

export function toDbItem(it, allm) {
  const step = x => (x ? { yang: x[0], gaya: x[1], p: x[2], mats: x[3].map(m => [allm[m[0]], m[1]]) } : null);
  const d = { n: it.n, id: it.id, cat: it.cat, cls: it.cls, lv: it.lv, evo: it.evo || null, steps: it.steps.map(step), ev: step(it.ev) };
  if (it.noScroll) { d.noScroll = true; d.need = it.need; d.needLabel = it.needLabel; }
  return d;
}
