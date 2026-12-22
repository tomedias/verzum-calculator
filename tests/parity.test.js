// The golden-master check: the data and settings built from the database rows alone equal what the site built before
// (tests/legacy/ keeps that code). No test library: see index.html for how to run them.
import * as legacySettings from "./legacy/settings.js";
import * as legacyShared from "./legacy/shared.js";
import { builtInRows } from "../src/data/asRows.js";
import { baseData } from "../src/store/rows.js";
import { defaultSettings, mergeSettings } from "../src/store/settings.js";
import { applyShared } from "../src/store/shared.js";
import { rows } from "./fixture.js";

const legacy = { ...legacySettings, ...legacyShared };
const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
// Deep comparison: key order does not matter, undefined is the same as absent. Throws naming the first path that differs.
function same(a, b, path) {
  if (Object.is(a, b)) return;
  const show = v => String(JSON.stringify(v)).slice(0, 120);
  const differ = () => { throw new Error(path + " differs: got " + show(a) + ", wanted " + show(b)); };
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) differ();
  if (Array.isArray(a) && a.length !== b.length) throw new Error(path + " differs: got " + a.length + " entries, wanted " + b.length);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) same(a[k], b[k], path + "." + k);
}

check("data and settings from the database alone equal what the site builds today", () => {
  const old = legacy.initialData();
  const a = legacy.applyShared(legacy.mergeSettings(legacy.defaultSettings(old), null, old), old, rows.prices, rows.settings, rows.items, rows.pity, []);
  const base = baseData(rows);
  const b = applyShared(defaultSettings(base), base, rows.prices, rows.settings, rows.items, rows.pity, []);
  for (const k of Object.keys(a.data)) same(b.data[k], a.data[k], "data." + k);
  same(b.settings, a.settings, "settings");
});
// The same without applyShared on top, which would hide a wrong starting value by laying the rows over it again.
check("page data from rows alone equals the old result", () => {
  const old = legacy.initialData();
  const a = legacy.applyShared(legacy.defaultSettings(old), old, rows.prices, rows.settings, rows.items, rows.pity, []);
  const b = baseData(rows);
  for (const k of Object.keys(a.data)) same(b[k], a.data[k], "data." + k);
  same(defaultSettings(b), a.settings, "settings");
});
check("saved settings come out the same through the old and the new code", () => {
  const saved = {
    v: 1, gaya: 19000000, thr: 0.25, localCfg: true, rules: { warMax: 7 }, own: { 1: 12345 },
    prices: { Mithril: 111, "Rank Token": 222, "Plant Chest": 333 }, over: { Mithril: 111, Gaya: 19000000 },
    sel: { item: "Heaven's tear earrings", frm: 2, to: 9, evo: true },
    plans: { "Soul crystal earrings": { picks: { 0: 1, 8: 4 }, pity: { 8: 3 } }, "Monk plate armour": { picks: { 3: 2 } } },
    filt: { cat: "Earrings", cls: "", q: "tear" }, have: { Mithril: 4, "Orc club": 2.7 },
    boost: { event: [true, 10], guild: [true, 250] }, budget: 25000000000,
    ext: {
      rod: [2, 8], pick: [1, 7], fish: [3, 20], mine: [4, 21], lead: [5, 30], brave: [23, 40], dragon: [6, 22], champ: [9, 40],
      pchance: [0.4, 0.6], chance: 0.7, evo: [true, false, true], skills: { 0: [3, 8], 2: [1, 5] }, skins: { 0: [true, false], 1: [false, true] },
      mount: { lv: [5, 25], skills: { 0: [2, 6], 2: [1, 3] } }, bio: { from: 2, to: 6, done: 4, timer: false, event: true },
      craft: { rows: [["Mithril", 3], ["Clam", 2]], yang: 5000, chance: 0.3, count: 4, item: "c1" },
      level: 91, petLevel: 70, rank: 1, cls: 2, group: 1, sortBy: "damage", ownSkins: [true],
      stats: { monsters: 161, metins: 60, attack: 2371, str: 90 }, sets: { Herbalist: true, "Skill Master": true }, perms: { "Boss Fish (Permanent)": true },
      equip: { earrings: { item: "Soul crystal earrings", lv: 7 }, belt: { item: "Linen belt", lv: 3 } }, alchemy: { jade: 6, ruby: 4 },
      hit: { cls: "shaman", weapon: "fan", atkMin: 1500, inDungeon: true, target: "metin", atkSpeed: 140, rates: { "shaman:fan": { hits: 14, seconds: 10, atkSpeed: 140 } } },
    },
  };
  const old = legacy.initialData(), base = baseData(rows), copy = () => JSON.parse(JSON.stringify(saved));
  const a = legacy.applyShared(legacy.mergeSettings(legacy.defaultSettings(old), copy(), old), old, rows.prices, rows.settings, rows.items, rows.pity, []);
  const b = applyShared(mergeSettings(defaultSettings(base), copy(), base), base, rows.prices, rows.settings, rows.items, rows.pity, []);
  for (const k of Object.keys(a.data)) same(b.data[k], a.data[k], "data." + k);
  same(b.settings, a.settings, "settings");
  // the comparison means nothing if the old code dropped the saved values as unknown
  const s = a.settings, e = s.ext;
  ok(s.sel.item === saved.sel.item && s.sel.evo === 1 && s.sel.to === 0 && s.rules.warMax === 7 && s.prices.Mithril === 111, "selection, rule or price dropped");
  ok(e.perms["Green potion (Permanent)"] && !e.sets.Herbalist && e.sets["Skill Master"], "sets were not moved to their items");
  ok(e.equip.earrings.lv === 7 && e.equip.belt.lv === 3 && e.hit.rates["shaman:fan"] && e.skills[2][1] === 5 && e.mount.skills[2][1] === 3, "ext values dropped");
});
check("the database's new rows equal the built-in files", () => {
  const B = builtInRows({ logo: "", sheet: "" }), v = (r, k) => JSON.parse(JSON.stringify(r.settings.find(x => x.key === k).value));
  for (const k of ["scrolls","materials","names","vnums","damage","damageRecipes"]) same(v(rows, k), v(B, k), k);
  const si = v(rows, "site"), sb = v(B, "site"); si.logo.src = sb.logo.src = ""; same(si, sb, "site");
  const ii = v(rows, "icons"), ib = v(B, "icons"); ii.sheet = ib.sheet = ""; same(ii, ib, "icons");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
