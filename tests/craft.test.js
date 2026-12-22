// Checks for the Crafting tab's cost. No test library: open tests/craft.html through a static server (see index.html).
import { craftPlan } from "../src/lib/craft.js";
import { bill } from "../src/lib/bills.js";
import { defaultSettings, mergeSettings } from "../src/store/settings.js";
import { data } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const px = n => ({ A: 100, B: 1000 })[n] || 0;

check("a sure craft costs the materials and the fee once per item", () => {
  const p = craftPlan({ rows: [["A", 2], ["B", 1]], yang: 500, chance: 1, count: 3 });
  const b = bill(p.lines, px);
  ok(p.tries === 3, "tries " + p.tries);
  ok(b.total === 3 * (200 + 1000 + 500), "total " + b.total);
  ok(b.need.A === 6 && b.need.B === 3 && b.yang === 1500, "amounts " + JSON.stringify(b));
});
check("a 50% chance doubles the tries and the cost", () => {
  const b = bill(craftPlan({ rows: [["A", 1]], yang: 100, chance: 0.5, count: 1 }).lines, px);
  ok(b.total === 400, "total " + b.total);
});
check("nothing to make, or nothing in it, is an empty bill", () => {
  ok(craftPlan({ rows: [["A", 1]], yang: 1, chance: 1, count: 0 }).lines.length === 0, "count 0");
  ok(craftPlan({ rows: [], yang: 0, chance: 1, count: 5 }).lines.length === 0, "no rows");
});
check("rows with no name or no amount are skipped; a bad chance counts as sure", () => {
  const p = craftPlan({ rows: [["", 3], ["A", 0], ["B", 2]], yang: 0, chance: 7, count: 1 });
  ok(p.chance === 1 && p.lines[0].items.length === 1 && p.lines[0].items[0][0] === "B", JSON.stringify(p));
});
check("saved crafting settings are read back, broken parts dropped", () => {
  const d = defaultSettings(data);
  ok(JSON.stringify(d.ext.craft) === JSON.stringify({ rows: [], yang: 0, chance: 1, count: 1, item: "" }), "defaults");
  const s = mergeSettings(d, { ext: { craft: { rows: [["A", 2], [5, 1], ["B", "x"], "junk"], yang: 2500, chance: 0.3, count: 4, item: "c1" } } }, data);
  ok(JSON.stringify(s.ext.craft) === JSON.stringify({ rows: [["A", 2]], yang: 2500, chance: 0.3, count: 4, item: "c1" }), JSON.stringify(s.ext.craft));
  const bad = mergeSettings(d, { ext: { craft: { yang: -1, chance: 0, count: -2 } } }, data);
  ok(JSON.stringify(bad.ext.craft) === JSON.stringify(d.ext.craft), JSON.stringify(bad.ext.craft));
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
