// The golden-master check: the data and settings built from the database rows alone equal what the site built before
// (tests/legacy/ keeps that code). No test library: see index.html for how to run them.
import * as legacySettings from "./legacy/settings.js";
import * as legacyShared from "./legacy/shared.js";
import { builtInRows } from "../src/data/asRows.js";
import { baseData } from "../src/store/rows.js";
import { defaultSettings } from "../src/store/settings.js";
import { applyShared } from "../src/store/shared.js";
import { rows } from "./fixture.js";

const legacy = { ...legacySettings, ...legacyShared };
const results = [];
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
