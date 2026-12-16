// Checks for the "fails until guaranteed" numbers. No test library: see index.html for how to run them.
import { pityFromRows, effectivePity, parsePity, shownPity } from "../src/lib/pity.js";
import { initialData, defaultSettings, mergeSettings } from "../src/store/settings.js";
import { applyShared } from "../src/store/shared.js";
import { compute } from "../src/lib/logic.js";

const results = [];
const sorted = v => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : Array.isArray(v) ? v.map(sorted) : v);
const same = (got, want) => { const a = JSON.stringify(sorted(got)), b = JSON.stringify(sorted(want)); if (a !== b) throw new Error("got " + a + ", wanted " + b); };
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// ----- reading database rows
check("rows become a map of item, then level", () => {
  same(pityFromRows([{ item: "A", level: 0, fails: 2 }, { item: "A", level: 8, fails: 3 }, { item: "B", level: 1, fails: 5 }]), { A: { 0: 2, 8: 3 }, B: { 1: 5 } });
});
check("a row with 0 means no guarantee, the same as no row", () => {
  same(pityFromRows([{ item: "A", level: 0, fails: 0 }, { item: "A", level: 1, fails: 0 }, { item: "A", level: 6, fails: 2 }]), { A: { 6: 2 } });
});
check("rows that make no sense are skipped", () => {
  same(pityFromRows([{ item: "A", level: 1, fails: -1 }, { item: "A", level: -1, fails: 2 }, { item: "A", level: "x", fails: 2 }, { item: "A", level: 2, fails: "y" }, { item: "", level: 3, fails: 2 }, { level: 3, fails: 2 }, null, { item: "A", level: 4, fails: 6 }]), { A: { 4: 6 } });
});
check("no rows at all is an empty map", () => { same(pityFromRows(undefined), {}); same(pityFromRows([]), {}); });

// ----- a visitor's temporary numbers over the shared ones
check("a visitor's number wins over the shared one", () => { same(effectivePity({ 0: 2, 8: 3 }, { 8: 5 }, false), { 0: 2, 8: 5 }); });
check("a visitor's 0 hides a shared number", () => { same(effectivePity({ 8: 3 }, { 8: 0 }, false), { 8: 0 }); });
check("an admin sees the shared numbers only", () => { same(effectivePity({ 8: 3 }, { 8: 5, 2: 4 }, true), { 8: 3 }); });
check("missing maps are fine", () => { same(effectivePity(undefined, undefined, false), {}); same(effectivePity(undefined, { 1: 2 }, false), { 1: 2 }); same(effectivePity(undefined, undefined, true), {}); });

// ----- what was typed in the box
check("a typed number is floored", () => { same(parsePity("3"), 3); same(parsePity(" 4 "), 4); same(parsePity("3.9"), 3); });
check("zero and below mean no guarantee", () => { same(parsePity("0"), 0); same(parsePity("-1"), 0); same(parsePity("-7"), 0); });
check("a step with no guarantee is shown as 0", () => { same(shownPity(-1), 0); same(shownPity(0), 0); same(shownPity(undefined), 0); same(shownPity(3), 3); });
check("an empty or unreadable entry is ignored", () => { same(parsePity(""), null); same(parsePity("   "), null); same(parsePity("abc"), null); same(parsePity(undefined), null); });

// ----- the browser no longer stores the numbers
const data = initialData();
check("the built-in data starts with no numbers", () => { same(data.pity, {}); });
check("the built-in plan keeps its scroll picks and has no numbers", () => {
  const plan = defaultSettings(data).plans["Soul crystal earrings"];
  ok(plan && Object.keys(plan.picks).length === 9, "nine picks expected");
  ok(!("pity" in plan), "pity is still in the built-in plan");
});
check("numbers in old saved settings are dropped, picks are kept", () => {
  const saved = { prices: {}, plans: { "Monk plate armour": { picks: { 0: 1 }, pity: { 0: 5 } }, "Iron plate armour": { pity: { 3: 2 } }, "Tiger plate armour": null } };
  const plans = mergeSettings(defaultSettings(data), saved, data).plans;
  same(plans["Monk plate armour"], { picks: { 0: 1 } });
  same(plans["Iron plate armour"], { picks: {} });
  same(plans["Tiger plate armour"], { picks: {} });
  ok(!JSON.stringify(plans).includes("pity"), "pity survived the merge");
});

// ----- loading from the database
check("shared numbers arrive in the data", () => {
  const s = defaultSettings(data);
  same(applyShared(s, data, [], [], [], [{ item: "Soul crystal earrings", level: 8, fails: 3 }]).data.pity, { "Soul crystal earrings": { 8: 3 } });
});
check("a database without the table gives no numbers", () => {
  const s = defaultSettings(data);
  same(applyShared(s, data, [], [], []).data.pity, {});
  same(applyShared(s, data, [], [], [], []).data.pity, {});
});

// ----- the maths uses whatever map it is given
check("a number on a step gives that step a maximum cost", () => {
  const s = defaultSettings(data), item = data.byName["Soul crystal earrings"];
  const cfg = { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own };
  const run = pity => compute(item, data.allm, cfg, { item: item.n, frm: 0, to: 9, evo: false }, { picks: { 8: 4 }, pity }).rows[8];
  const withNumber = run(effectivePity({ 8: 3 }, undefined, false)), hidden = run(effectivePity({ 8: 3 }, { 8: 0 }, false));
  ok(withNumber.pity === 3 && withNumber.maxc !== null, "the shared number was not used");
  ok(shownPity(hidden.pity) === 0 && hidden.maxc === null, "the visitor's 0 did not hide the shared number");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
