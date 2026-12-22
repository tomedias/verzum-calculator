// The page's data built from the database rows alone: { prices, settings, items, pity } (see lib/serverFile.js).
import { indexItems, damageItemNames } from "./settings.js";
import { GAYA_ROW, itemFromDb } from "./shared.js";
import { pityFromRows } from "../lib/pity.js";
import { priceAgeFrom, freshnessFrom } from "../lib/freshness.js";
import { inOrder } from "../lib/keyOrder.js";

const isObject = v => !!v && typeof v === "object" && !Array.isArray(v);
const isText = v => typeof v === "string" && v !== "";
const list = Array.isArray;
const texts = v => list(v) && v.every(isText);
const objectOr = v => (isObject(v) ? v : {});
const listOr = v => (list(v) ? v : []);

// The parts of `extra`, each with the shape the tabs read it by (only the outside of it: a part broken further in costs
// the tabs that show it, see components/ErrorBoundary.jsx). In a fixed order, since the database does not keep one: the
// Admin tab's review lists changes in it.
const EXTRA = {
  tools: list, evo: list, skills: list, skins: list,
  book: v => isObject(v) && list(v.gems),
  passive: list, passives4: list, pbooks: list, crp: list, esp: list,
  mount: v => isObject(v) && [v.evo, v.skills, v.levels].every(list),
  biology: list,
};

// The settings rows the page cannot work without, each with what makes it usable.
const WELL_FORMED = {
  site: v => isText(v.name) && list(v.tabs) && list(v.languages),
  scrolls: v => list(v) && v.length === 5 && texts(v),
  materials: v => texts(v.upgrade) && texts(v.extra),
  icons: v => isText(v.sheet) && v.cols > 0 && isObject(v.cells),
  rules: v => isObject(v.rules),
  recipes: v => list(v) && v.length > 0,
  extra: v => Object.entries(EXTRA).every(([part, fits]) => fits(v[part])),
};
export const REQUIRED_ROWS = Object.keys(WELL_FORMED);

const settingsOf = rows => Object.fromEntries(rows.settings.map(r => [r.key, r.value]));

// The required rows that are absent or malformed, plus "items" when there is no item.
export function missingRows(rows) {
  const cfg = settingsOf(rows);
  const missing = REQUIRED_ROWS.filter(k => !cfg[k] || !WELL_FORMED[k](cfg[k]));
  return rows.items.length ? missing : missing.concat("items");
}

// The Damage tab's data with its recipes, or null (no Damage tab) when the row is absent or lacks a list it needs.
function damageFrom(damage, made) {
  if (!isObject(damage) || ![damage.rank, damage.temporary, damage.sets].every(list)) return null;
  const { recipes, leftOut } = objectOr(made);
  return { ...damage, recipes: objectOr(recipes), leftOut: listOr(leftOut) };
}

// { damage, names }: that data and the items only it prices. When it is broken further in, the page goes on without it.
function damagePart(cfg) {
  try {
    const damage = damageFrom(cfg.damage, cfg.damageRecipes);
    return { damage, names: damageItemNames(damage) };
  } catch (e) {
    console.error("The damage data (rows damage and damageRecipes) cannot be used, so there is no Damage tab:", e);
    return { damage: null, names: [] };
  }
}

// The names per language, e.g. { pt: { "Clam": "…" } }.
function namesFrom(value) {
  const names = objectOr(value);
  return "pt" in names ? { ...names, pt: objectOr(names.pt) } : names;
}

// The rules in a fixed order, since the database does not keep one: the user's saved settings hold them.
const RULES = ["bless", "warMax", "warP", "hb", "nobleMax", "nobleRamp", "magicPity"];

// Everything the page shows that is not a user setting. Check missingRows first: it expects every required row.
// allm is every priced material, mats (equipment upgrades) then xmats: item steps refer to materials by their position in it.
// pity is the "fails until guaranteed" numbers, { item: { level: fails } }.
// priceAge is when each shared price was last saved (see lib/freshness.js).
// defaults is what the user's settings start from (see defaultSettings in settings.js).
export function baseData(rows) {
  const cfg = settingsOf(rows);
  const mats = cfg.materials.upgrade;
  const { damage, names } = damagePart(cfg);
  const xmats = [...cfg.materials.extra];
  for (const n of names) if (!mats.includes(n) && !xmats.includes(n)) xmats.push(n);
  const allm = mats.concat(xmats);
  // position of a material in allm, adding it when only an item knows it
  const idx = n => {
    let i = allm.indexOf(n);
    if (i < 0) { xmats.push(n); allm.push(n); i = allm.length - 1; }
    return i;
  };
  const indexed = indexItems(rows.items.map(r => itemFromDb(r.data, idx)));

  // Only names in allm get a starting price: applyShared adds the other price rows.
  const priceOf = Object.fromEntries(rows.prices.map(r => [r.name, +r.price || 0]));
  const start = cfg.site.start || {}, known = indexed.byName[start.item], first = known || indexed.items[0];
  const defaults = {
    prices: Object.fromEntries(allm.map(n => [n, priceOf[n] || 0])),
    gaya: priceOf[GAYA_ROW] || 0,
    rules: inOrder(cfg.rules.rules, RULES),
    thr: +cfg.rules.thr || 0,
    recipes: cfg.recipes,
    sel: { item: first.n, frm: 0, to: first.mx, evo: false },
    plans: known ? { [known.n]: { picks: start.picks || {} } } : {},
  };
  const { sheet, cols, cells } = cfg.icons;
  return {
    ...indexed, mats, xmats, allm, extra: inOrder(cfg.extra, Object.keys(EXTRA)), pity: pityFromRows(rows.pity),
    crafts: listOr(cfg.crafts),
    priceAge: priceAgeFrom(rows.prices, [], GAYA_ROW), freshness: freshnessFrom(cfg.freshness),
    site: cfg.site, scrolls: cfg.scrolls, icons: { sheet, cols, cells }, names: namesFrom(cfg.names), vnums: objectOr(cfg.vnums),
    damage, defaults,
  };
}
