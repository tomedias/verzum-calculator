// Checks for "You have" in the calculator. No test library: open tests/have.html through a static server (see index.html).
import { compute, haveCover, scrollCosts } from "../src/lib/logic.js";
import { initialData, defaultSettings } from "../src/store/settings.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
// The difference of two totals in the billions loses digits, so the allowed error grows with the total.
const near = (a, b, size) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)) + 1e-13 * Math.abs(size);

const data = initialData(), s = defaultSettings(data);
// Scrolls are crafted from materials too: their prices are fixed here, so only the material's own use is measured.
const fixed = Object.fromEntries(scrollCosts({ prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, own: {} }).c.map((v, k) => [k, v]));
const cfg = prices => ({ prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: fixed });
const run = (item, prices, sel, plan) => compute(item, data.allm, cfg(prices), sel, plan || { picks: {}, pity: {} });
const totals = r => ({ nofail: r.totals.nofail.total, avg: r.totals.avg.total, best: r.totals.best, max: r.totals.max });

// One more Yang on a material's price must add, to each total, exactly the amount of it that total uses.
// That ties need[].q/avg/best/max to the totals themselves.
const items = data.items.filter(i => i.mx > 0);
const cases = [];
for (const item of items.filter((_, k) => k % 7 === 0)) {
  cases.push([item, { frm: 0, to: item.mx, evo: false }, null]);
  if (item.ev) cases.push([item, { frm: 0, to: item.mx, evo: true }, null]);
  cases.push([item, { frm: Math.min(3, item.mx - 1), to: item.mx, evo: false }, { picks: {}, pity: { [item.mx - 1]: 3 } }]);
}
check("each total grows by the amount of a material it uses (" + cases.length + " plans)", () => {
  for (const [item, sel, plan] of cases) {
    const base = run(item, s.prices, sel, plan), t0 = totals(base);
    for (const k of Object.keys(base.need)) {
      const name = data.allm[k], e = base.need[k];
      const t1 = totals(run(item, { ...s.prices, [name]: (+s.prices[name] || 0) + 1 }, sel, plan));
      for (const [key, q] of [["nofail", e.q], ["avg", e.avg], ["best", e.best], ["max", e.max]]) {
        if (t0[key] === null) continue;
        ok(near(t1[key] - t0[key], q, t0[key]), `${item.n} ${JSON.stringify(sel)} ${name} ${key}: +${t1[key] - t0[key]} vs ${q}`);
      }
    }
  }
});
check("what you have is counted up to what each total uses, at its price", () => {
  const need = { 0: { q: 10, avg: 25, best: 20, max: 40 }, 1: { q: 2, avg: 3, best: 3, max: 4 } };
  const c = haveCover(need, ["A", "B"], { A: 100, B: 0 }, { A: 22, B: 9 });
  ok(c.nofail === 1000 && c.avg === 2200 && c.best === 2000 && c.max === 2200, JSON.stringify(c));
});
check("nothing owned takes nothing off", () => {
  const c = haveCover({ 0: { q: 1, avg: 1, best: 1, max: 1 } }, ["A"], { A: 5 }, {});
  ok(c.nofail === 0 && c.avg === 0 && c.best === 0 && c.max === 0, JSON.stringify(c));
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
