// Checks for the page data built from database rows (store/rows.js). No test library: see index.html for how to run them.
import { REQUIRED_ROWS, missingRows, baseData } from "../src/store/rows.js";
import { defaultSettings, mergeSettings } from "../src/store/settings.js";
import { applyShared } from "../src/store/shared.js";
import { rows } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

const without = key => ({ ...rows, settings: rows.settings.filter(r => r.key !== key) });
const withRow = (key, value) => ({ ...rows, settings: rows.settings.filter(r => r.key !== key).concat({ key, value }) });
check("the fixture lacks nothing", () => ok(missingRows(rows).length === 0, missingRows(rows).join()));
check("each required row is reported when absent", () => {
  for (const k of REQUIRED_ROWS) ok(missingRows(without(k)).includes(k), k);
  ok(missingRows({ ...rows, items: [] }).includes("items"), "items");
});
check("a malformed required row counts as missing", () => {
  ok(missingRows(withRow("icons", { sheet: "x", cols: 20 })).includes("icons"), "icons without cells");
  ok(missingRows(withRow("site", { name: "V", tabs: "all", languages: ["en"] })).includes("site"), "tabs not a list");
  ok(missingRows(withRow("scrolls", ["a", "b"])).includes("scrolls"), "two scrolls");
  ok(missingRows(withRow("extra", { skills: [] })).includes("extra"), "extra without mount");
});
check("page data has every field", () => {
  const d = baseData(rows);
  for (const k of ["items","byName","cats","mats","xmats","allm","extra","pity","crafts","priceAge","freshness","site","scrolls","icons","names","vnums","damage","defaults"]) ok(k in d, k);
  ok(d.allm.length === d.mats.length + d.xmats.length && d.mats.length === 24, "materials");
  ok(d.damage.recipes && Array.isArray(d.damage.leftOut), "damage recipes");
});
check("optional rows may be absent", () => {
  const d = baseData(["names","vnums","damage","damageRecipes","crafts","freshness"].reduce((r, k) => ({ ...r, settings: r.settings.filter(x => x.key !== k) }), rows));
  ok(d.damage === null && Object.keys(d.vnums).length === 0 && Object.keys(d.names).length === 0, "empty");
  ok(defaultSettings(d).prices && mergeSettings(defaultSettings(d), { prices: {}, ext: { sets: { x: true } } }, d), "settings still build");
});
check("an unknown start item falls back to the first item", () => {
  const s = rows.settings.find(r => r.key === "site").value, d = baseData(withRow("site", { ...s, start: { item: "No such item", picks: {} } }));
  ok(d.defaults.sel.item === d.items[0].n, d.defaults.sel.item);
});
check("old saved settings with unknown names still load", () => {
  const d = baseData(rows), s = mergeSettings(defaultSettings(d), { prices: { "No such material": 5 }, sel: { item: "No such item", frm: 0, to: 9, evo: false } }, d);
  const out = applyShared(s, d, rows.prices, rows.settings, rows.items, rows.pity, []);
  // the item the site starts on is shown instead, as it always was
  ok(out.settings.sel.item === rows.settings.find(r => r.key === "site").value.start.item && !("No such material" in out.settings.prices), out.settings.sel.item);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
