// Checks for "What can my budget reach?" (lib/budget.js). No test library: see index.html for how to run them.
import { buildSteps, simulate } from "../src/lib/unlucky.js";
import { reachTable, budgetReach, shownRows, quantile, shareWithin } from "../src/lib/budget.js";
import { computeChain } from "../src/lib/logic.js";
import { mergeSettings, defaultSettings } from "../src/store/settings.js";
import { data } from "./fixture.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-9))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// the same made-up world as unlucky.test.js
const mats = ["Mat A"];
const rules = { bless: 1000, warMax: 0, warP: 1, hb: 0.1, nobleMax: 75, magicPity: true, nobleRamp: 0 };
const cfg = {
  prices: { "Mat A": 100 }, gaya: 0, rules, thr: 0, own: {},
  recipes: [1, 2, 3, 4].map(s => ({ s, opts: [[["Yang", [0, 500, 600, 700, 800][s]]]] })),
};
const step = (yang, p) => [yang, 0, p, [[0, 1]]];
const item = { n: "Test ring", cat: "", cls: "", lv: 30, mx: 3, steps: [step(1000, 0.3), step(2000, 0.3), step(3000, 0.2)] };
const sure = { n: "Sure ring", cat: "", cls: "", lv: 30, mx: 2, steps: [step(1000, 1), step(2000, 1)] };
const segsFor = (it, sel, picks, chain) => {
  const r = computeChain(chain || [it], mats, cfg, sel, () => ({ picks: picks || {}, pity: {} }));
  return { r, segs: buildSteps(r, rules) };
};
const noblePlan = { 0: 3, 1: 3, 2: 3 };

check("quantile and shareWithin on a small list", () => {
  const a = Float64Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  ok(quantile(a, 0.9) === 9, "q90 " + quantile(a, 0.9));
  ok(quantile(a, 0.5) === 5, "q50");
  near(shareWithin(a, 5), 0.5); near(shareWithin(a, 0), 0); near(shareWithin(a, 100), 1);
  ok(quantile(new Float64Array(0), 0.5) === Infinity, "empty");
});
check("100% steps: every run pays the same, row by row", () => {
  const { segs } = segsFor(sure, { item: "Sure ring", frm: 0, to: 2, evo: 0 }, { 0: 0, 1: 0 });
  const rows = reachTable(segs, 200, 1);
  ok(rows.length === 2, "rows " + rows.length);
  ok(rows[0].L === 1 && rows[1].L === 2, "levels");
  near(rows[0].avg, 1100 + 1000); near(rows[1].avg, 1100 + 1000 + 2100 + 1000);
  near(rows[1].sure, rows[1].avg);
});
check("the last row's average matches the Calculator's average (Noble, no drops)", () => {
  const { r, segs } = segsFor(item, { item: "Test ring", frm: 0, to: 3, evo: 0 }, noblePlan);
  const rows = reachTable(segs, 30000, 5);
  near(rows[2].avg, r.totals.avg.total, r.totals.avg.total * 0.02, "within 2%");
});
check("each row's average matches the Calculator stopped at that level (Blessing, with drops)", () => {
  const bless = { 0: 0, 1: 0, 2: 0 };
  const rows = reachTable(segsFor(item, { item: "Test ring", frm: 0, to: 3, evo: 0 }, bless).segs, 30000, 8);
  for (const to of [1, 2, 3]) {
    const want = segsFor(item, { item: "Test ring", frm: 0, to, evo: 0 }, bless).r.totals.avg.total;
    near(rows[to - 1].avg, want, want * 0.03, "+" + to);
  }
});
check("starting at +1 gives rows for +2 and +3 only", () => {
  const rows = reachTable(segsFor(item, { item: "Test ring", frm: 1, to: 3, evo: 0 }, noblePlan).segs, 500, 2);
  ok(rows.map(r => r.L).join() === "2,3", rows.map(r => r.L).join());
});
check("an evolution chain has an 'evolved' row and then the next item's levels", () => {
  const a = { ...item, n: "Ring A", ev: [5000, 0, 1, [[0, 1]]], evo: "Ring B" };
  const b = { ...item, n: "Ring B", mx: 2, steps: item.steps.slice(0, 2) };
  const { segs } = segsFor(a, { item: "Ring A", frm: 0, to: 2, evo: 1 }, noblePlan, [a, b]);
  const rows = reachTable(segs, 2000, 3);
  ok(rows.map(r => (r.evo ? "E" : "") + r.gi + ":" + r.L).join() === "0:1,0:2,0:3,E1:0,1:1,1:2", rows.map(r => (r.evo ? "E" : "") + r.gi + ":" + r.L).join());
  for (let i = 1; i < rows.length; i++) ok(rows[i].avg >= rows[i - 1].avg, "averages rise");
});
check("the chance falls row by row, and sure/even point at the right rows", () => {
  const rows = reachTable(segsFor(item, { item: "Test ring", frm: 0, to: 3, evo: 0 }, noblePlan).segs, 5000, 4);
  const budget = quantile(rows[1].sorted, 0.95);
  const res = budgetReach(rows, budget);
  for (let i = 1; i < res.rows.length; i++) ok(res.rows[i].chance <= res.rows[i - 1].chance, "falls");
  ok(res.sure === 1, "sure " + res.sure);
  ok(res.even >= res.sure, "even " + res.even);
  ok(budgetReach(rows, 1).even === -1 && budgetReach(rows, 1).sure === -1, "tiny budget reaches nothing");
  ok(budgetReach(rows, 0).rows[0].chance === null, "no budget, no chance");
});
check("shownRows stops after the first row under 1%", () => {
  const rows = [0.99, 0.5, 0.005, 0.001].map(chance => ({ chance }));
  ok(shownRows(rows, 10).length === 3, "cut");
  ok(shownRows(rows, 0).length === 4, "no budget shows all");
});
check("simulate without opt.reach is unchanged and has no reach", () => {
  const { segs } = segsFor(item, { item: "Test ring", frm: 0, to: 3, evo: 0 }, noblePlan);
  const a = simulate(segs, null, 2000, 9), b = simulate(segs, null, 2000, 9, { reach: true });
  ok(a.reach === null, "reach");
  near(a.avgCost, b.avgCost, 1e-6, "same runs");
});
check("the budget is saved and read back; bad values are ignored", () => {
  const base = defaultSettings(data);
  ok(base.budget === 0, "default");
  ok(mergeSettings(base, { budget: 25e9 }, data).budget === 25e9, "kept");
  ok(mergeSettings(base, { budget: -5 }, data).budget === 0, "negative");
  ok(mergeSettings(base, { budget: "abc" }, data).budget === 0, "text");
});
check("budget text exists in both languages", () => {
  for (const k of ["budget.title", "budget.have", "budget.ph", "budget.prompt", "budget.sure", "budget.even", "budget.all", "budget.notSure", "budget.notEven", "budget.evolved", "budget.getTo", "budget.avg", "budget.sureCost", "budget.chance", "budget.note"]) ok(en[k] && pt[k], k);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
