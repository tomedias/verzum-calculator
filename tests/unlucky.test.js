// Checks for the Bad luck tab's maths and saved tries. No test library: see index.html for how to run them.
import {
  buildSteps, analyse, simulate, compareCost, passesNeeded, guaranteedTries, chanceAtLeast, chanceAtMost,
  chanceFewer, averageFails, luckWord, canFail, oneIn, sharePct, shareText, cleanEntry, wonScroll,
} from "../src/lib/unlucky.js";
import { cleanSave, makeSave, readSaves, writeSaves, addSave, MAX_SAVES } from "../src/lib/luckSaves.js";
import { computeChain, bonusOf } from "../src/lib/logic.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-9))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// ----- a made-up world: one material at 100 Yang, scroll prices 1000 / 500 / 600 / 700 / 800
const mats = ["Mat A"];
const rules = { bless: 1000, warMax: 0, warP: 1, hb: 0.1, nobleMax: 75, magicPity: true };
const cfg = {
  prices: { "Mat A": 100 }, gaya: 0, rules, thr: 0, own: {},
  recipes: [1, 2, 3, 4].map(s => ({ s, opts: [[["Yang", [0, 500, 600, 700, 800][s]]]] })),
};
const step = (yang, p) => [yang, 0, p, [[0, 1]]];
// three steps: 30%, 30%, 20%
const item = { n: "Test ring", cat: "", cls: "", lv: 30, mx: 3, steps: [step(1000, 0.3), step(2000, 0.3), step(3000, 0.2)] };
const segsFor = (it, sel, picks, pity, chain) => {
  const r = computeChain(chain || [it], mats, cfg, sel, x => ({ picks: (picks && picks[x.n]) || picks || {}, pity: (pity && pity[x.n]) || pity || {} }));
  return { r, segs: buildSteps(r, rules) };
};
const blessPlan = { 0: 0, 1: 0, 2: 0 };
const noblePlan = { 0: 3, 1: 3, 2: 3 };
const one = (p, n, extra) => ({ p: [p, p, Math.min(1, p + 0.1), p, p], pos: [true, true, true, true, true], drop: [true, true, true, false, false], guar: [false, false, false, n >= 1, n >= 1], n: n || 0, ...(extra || {}) });

// ----- one scroll, one step
check("no guarantee, 30%, 10 fails: chance of 10 or more is 0.7^10", () => {
  near(chanceAtLeast(one(0.3), [10, 0, 0, 0, 0], 0, 1, 0), Math.pow(0.7, 10));
});
check("0 fails: chance of 0 or more is 1", () => { near(chanceAtLeast(one(0.3), [0, 0, 0, 0, 0], 0, 1, 0), 1); });
check("guarantee 5, 30%, 5 Noble fails then the guaranteed try: 0.7^5", () => {
  const s = one(0.3, 5), f = [0, 0, 0, 5, 0];
  const g = guaranteedTries(s, f, 3, 1);
  ok(g === 1, "guaranteed tries " + g);
  near(chanceAtLeast(s, f, 3, 1, g), Math.pow(0.7, 5));
  near(chanceAtMost(s, f, 3, 1, g), 1, 1e-12, "nobody can fail more");
});
check("two passes at 50%: 0, 1 and 2 fails", () => {
  const s = one(0.5);
  near(chanceAtLeast(s, [0, 0, 0, 0, 0], 0, 2, 0), 1);
  near(chanceAtLeast(s, [1, 0, 0, 0, 0], 0, 2, 0), 0.75);
  near(chanceAtLeast(s, [2, 0, 0, 0, 0], 0, 2, 0), 0.5);
});
check("matches the formula for fails before the S-th success", () => {
  const binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  for (const [p, S, F] of [[0.3, 3, 7], [0.15, 2, 20], [0.6, 4, 3], [0.05, 1, 40]]) {
    let below = 0;
    for (let k = 0; k < F; k++) below += binom(k + S - 1, k) * Math.pow(p, S) * Math.pow(1 - p, k);
    near(chanceAtLeast(one(p), [F, 0, 0, 0, 0], 0, S, 0), 1 - below, 1e-9, p + "/" + S + "/" + F);
  }
});
check("very rare results do not round down to 0", () => {
  const u = chanceAtLeast(one(0.5), [80, 0, 0, 0, 0], 0, 1, 0);
  ok(u > 0 && Math.abs(u / Math.pow(0.5, 80) - 1) < 1e-9, "got " + u);
});

// ----- mixed scrolls
check("6 Blessing and 2 Noble fails at 30%: 0.7^8", () => {
  near(chanceAtLeast(one(0.3), [6, 0, 0, 2, 0], 3, 1, 0), Math.pow(0.7, 8));
});
check("6 Handbook (40%) and 2 Noble (30%) fails: 0.6^6 × 0.7^2", () => {
  near(chanceAtLeast(one(0.3), [0, 0, 6, 2, 0], 3, 1, 0), Math.pow(0.6, 6) * Math.pow(0.7, 2));
});
check("the order of the scrolls does not matter", () => {
  near(chanceFewer([0.3, 0.4, 0.2, 0.5], 2), chanceFewer([0.5, 0.2, 0.4, 0.3], 2), 1e-12);
});
check("fails typed for a scroll that cannot be used are ignored", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  ok(!segs[0].steps[0].pos[1], "War is off with warMax 0");
  const a = analyse(segs, { "Test ring": { 0: { f: [0, 9, 0, 0, 0] } } });
  ok(a.segs[0].rows[0].fails === 0, "fails " + a.segs[0].rows[0].fails);
});
check("the passing scroll: picked, else the only one with fails, else the plan's", () => {
  const s = { pos: [true, false, true, true, true], plan: 0 };
  ok(wonScroll(s, cleanEntry({ f: [0, 0, 0, 0, 0], won: 4 })) === 4, "picked");
  ok(wonScroll(s, cleanEntry({ f: [0, 0, 0, 3, 0] })) === 3, "only one");
  ok(wonScroll(s, cleanEntry({ f: [2, 0, 0, 3, 0] })) === 0, "plan");
  ok(wonScroll(s, cleanEntry({ f: [0, 0, 0, 0, 0], won: 1 })) === 0, "a scroll that cannot be used is not taken");
});

// ----- passes and guarantees
check("drop-scroll fails add passes below; Noble and Magic Stone fails do not", () => {
  const st = [0, 1, 2].map(() => ({ inr: 1, drop: [true, true, true, false, false] }));
  const S = passesNeeded(st, [[0, 0, 0, 0, 0], [4, 0, 1, 2, 0], [0, 0, 0, 0, 3]]);
  ok(JSON.stringify(S) === JSON.stringify([6, 1, 1]), JSON.stringify(S));
});
check("a step below the current level is passed only after drops", () => {
  const { segs } = segsFor(item, { frm: 1, to: 3, evo: 0 }, blessPlan);
  let a = analyse(segs, {});
  ok(a.segs[0].rows[0].S === 0 && !a.segs[0].rows[0].show, "no drops");
  a = analyse(segs, { "Test ring": { 1: { f: [3, 0, 0, 0, 0] } } });
  ok(a.segs[0].rows[0].S === 3 && a.segs[0].rows[0].show, "three drops: " + a.segs[0].rows[0].S);
});
check("guaranteed tries: the fewest that fit, never more than the passes", () => {
  const s = one(0.3, 3);
  ok(guaranteedTries(s, [0, 0, 0, 3, 0], 3, 1) === 1, "a");
  ok(guaranteedTries(s, [0, 0, 0, 2, 0], 3, 1) === 0, "b");
  ok(guaranteedTries(s, [0, 0, 0, 5, 0], 3, 2) === 1, "c");
  ok(guaranteedTries(s, [0, 0, 0, 6, 0], 3, 2) === 2, "d");
  ok(guaranteedTries(s, [9, 0, 0, 3, 0], 0, 1) === 0, "passed with a Blessing Scroll");
});
check("too many guarantee-scroll fails is flagged", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, noblePlan, { 1: 3 });
  const a = analyse(segs, { "Test ring": { 1: { f: [0, 0, 0, 4, 0] } } });
  ok(a.segs[0].rows[1].bad === "tooMany", "bad " + a.segs[0].rows[1].bad);
  ok(a.impossible === 1, "impossible " + a.impossible);
  ok(analyse(segs, { "Test ring": { 1: { f: [0, 0, 0, 3, 0] } } }).impossible === 0, "3 is fine");
});
check("fails typed under a scroll with a 100% chance are ignored", () => {
  const sure = { ...item, n: "Sure", steps: [step(1000, 1), step(1000, 0.5), step(1000, 0.5)] };
  const { segs } = segsFor(sure, { frm: 0, to: 3, evo: 0 }, { 0: 0, 1: 0, 2: 0 });
  const a = analyse(segs, { Sure: { 0: { f: [2, 0, 0, 0, 0] } } });
  ok(a.segs[0].rows[0].fails === 0 && !a.segs[0].rows[0].bad && a.fails === 0, JSON.stringify(a.segs[0].rows[0]));
  ok(!canFail(segs[0].steps[0], 0) && canFail(segs[0].steps[1], 0), "canFail");
  const war = computeChain([item], mats, { ...cfg, rules: { ...rules, warMax: 3 } }, { frm: 0, to: 3, evo: 0 }, () => ({ picks: { 0: 1 }, pity: {} }));
  const ws = buildSteps(war, { ...rules, warMax: 3 })[0].steps[0];
  ok(ws.pos[1] && !canFail(ws, 1) && canFail(ws, 0), "Scroll of War at 100% cannot fail");
});
check("Magic Stone uses the guarantee only when the rules say so", () => {
  const r = computeChain([item], mats, cfg, { frm: 0, to: 3, evo: 0 }, () => ({ picks: noblePlan, pity: { 0: 2 } }));
  ok(buildSteps(r, rules)[0].steps[0].guar[4], "with magicPity");
  ok(!buildSteps(r, { ...rules, magicPity: false })[0].steps[0].guar[4], "without");
});

// ----- what was paid
check("paid cost by hand, with a mix of scrolls", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  // +0: passed with Blessing once after the drop below → passes 1 + 2 (two Blessing fails on +1)
  // +1: 2 Blessing fails, 1 Noble fail, passed with Noble.  +2: nothing failed.
  const a = analyse(segs, { "Test ring": { 1: { f: [2, 0, 0, 1, 0], won: 3 } } });
  const m = [1100, 2100, 3100];
  const want = 3 * (m[0] + 1000) + 2 * (m[1] + 1000) + 2 * (m[1] + 700) + (m[2] + 1000);
  near(a.paid, want, 1e-6);
  ok(a.tries === 3 + 4 + 1 && a.fails === 3, "tries " + a.tries + " fails " + a.fails);
  near(a.mats[0], 8, 1e-9, "materials");
});
check("no fails at all costs what 'If nothing fails' says", () => {
  const { r, segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  near(analyse(segs, {}).paid, r.totals.nofail.total, 1e-6);
});
check("guaranteed tries are paid with a Blessing Scroll", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, noblePlan, { 2: 2 });
  const a = analyse(segs, { "Test ring": { 2: { f: [0, 0, 0, 2, 0] } } });
  const s = segs[0].steps;
  const want = (s[0].m + 700) + (s[1].m + 700) + 2 * (s[2].m + 700) + (s[2].m + 1000);
  near(a.paid, want, 1e-6);
});
check("evolutions and turn-backs at +0 are paid", () => {
  const A = { n: "A", cat: "", cls: "", lv: 30, mx: 2, steps: [step(1000, 0.5), step(1000, 0.5)], ev: [5000, 0, 1, [[0, 2]]], evo: "B" };
  const B = { n: "B", cat: "", cls: "", lv: 30, mx: 2, steps: [step(2000, 0.5), step(2000, 0.5)], prev: { n: "A", ev: A.ev } };
  const { r, segs } = segsFor(A, { frm: 0, to: 2, evo: 1 }, { A: { 0: 0, 1: 0 }, B: { 0: 0, 1: 0 } }, {}, [A, B]);
  const base = analyse(segs, {}).paid;
  near(base, r.totals.nofail.total, 1e-6, "no fails");
  const a = analyse(segs, { B: { 0: { f: [2, 0, 0, 0, 0] } } });
  const evoCost = 5000 + 200 + 1000;
  near(a.paid - base, 2 * (2100 + 1000) + 2 * evoCost, 1e-6, "two turn-backs");
});

// ----- the simulation
check("same seed, same result", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  const a = analyse(segs, {});
  ok(simulate(segs, a, 3000, 7).avgCost === simulate(segs, a, 3000, 7).avgCost, "differs");
});
const avgMatches = (label, it, sel, picks, pity, chain) => check("simulated average matches the Calculator: " + label, () => {
  const { r, segs } = segsFor(it, sel, picks, pity, chain);
  const sim = simulate(segs, analyse(segs, {}), 50000, 99);
  near(sim.avgCost / r.totals.avg.total, 1, 0.01, "avg " + sim.avgCost + " vs " + r.totals.avg.total);
});
avgMatches("Blessing plan", item, { frm: 0, to: 3, evo: 0 }, blessPlan);
avgMatches("Noble plan with guarantees", item, { frm: 0, to: 3, evo: 0 }, noblePlan, { 0: 2, 1: 3, 2: 4 });
avgMatches("starting above +0", item, { frm: 1, to: 3, evo: 0 }, blessPlan);
{
  const A = { n: "A", cat: "", cls: "", lv: 30, mx: 2, steps: [step(1000, 0.5), step(1000, 0.4)], ev: [5000, 0, 1, [[0, 2]]], evo: "B" };
  const B = { n: "B", cat: "", cls: "", lv: 30, mx: 2, steps: [step(2000, 0.4), step(2000, 0.3)], prev: { n: "A", ev: A.ev } };
  avgMatches("with an evolution", A, { frm: 0, to: 2, evo: 1 }, { A: { 0: 0, 1: 0 }, B: { 0: 0, 1: 0 } }, {}, [A, B]);
}
check("simulated average fails on a step match the formulas", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, noblePlan, { 2: 3 });
  const sim = simulate(segs, analyse(segs, {}), 50000, 3);
  near(sim.avgFails[0][1] / averageFails(0.3, 0, 1), 1, 0.02, "no guarantee");
  near(sim.avgFails[0][2] / averageFails(0.2, 3, 1), 1, 0.02, "guarantee 3");
});
check("one more fail never makes the overall result look luckier", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  let last = 2;
  for (const f of [0, 2, 4, 8]) {
    const a = analyse(segs, { "Test ring": { 2: { f: [f, 0, 0, 0, 0] } } });
    const U = compareCost(simulate(segs, a, 5000, 1).costs, a.paid).U;
    ok(U <= last + 1e-12, "fails " + f + ": " + U + " after " + last);
    last = U;
  }
});
check("no fails: almost every run costs as much or more", () => {
  const { segs } = segsFor(item, { frm: 0, to: 3, evo: 0 }, blessPlan);
  const a = analyse(segs, {});
  ok(compareCost(simulate(segs, a, 5000, 1).costs, a.paid).U > 0.999, "U");
});

// ----- words and text
check("verdict words at each edge", () => {
  const w = [[0.0009, 1, "cursed"], [0.001, 1, "extreme"], [0.009, 1, "extreme"], [0.01, 1, "very"], [0.049, 1, "very"], [0.05, 1, "unlucky"],
    [0.249, 1, "unlucky"], [0.25, 1, "normal"], [1, 0.25, "normal"], [1, 0.249, "lucky"], [1, 0.049, "veryLucky"], [1, 0.0099, "blessed"]];
  for (const [U, L, want] of w) ok(luckWord(U, L) === want, U + "/" + L + " gave " + luckWord(U, L));
});
check("1 in N", () => {
  ok(oneIn(0.0282) === 35, String(oneIn(0.0282)));
  ok(oneIn(5e-7) === null && oneIn(0) === null, "under a million");
  ok(sharePct(0.975) === "97.5%" && sharePct(0.5) === "50%" && sharePct(0.9995) === "99.95%", sharePct(0.975) + " " + sharePct(0.9995));
});
check("the copied text, in both languages", () => {
  const tr = d => (k, v) => d[k].replace(/\{(\w+)\}/g, (_, x) => v[x]);
  const v = { item: "Ring", from: 5, to: 9, word: "very", pct: "97.5%", n: 40, tries: 31, avg: "17.4", short: "41.2kk", link: "https://x/#unlucky", lucky: false };
  const e = shareText(tr(en), v);
  ok(e === "Ring +5 → +9: Very unlucky, unluckier than 97.5% of players (about 1 in 40). 31 tries instead of 17.4 on average; bad luck cost me 41.2kk Yang. Verzum upgrade calculator: https://x/#unlucky", e);
  const p = shareText(tr(pt), { ...v, lucky: true, word: "lucky" });
  ok(p.startsWith("Ring +5 → +9: Com sorte, mais sorte do que 97.5%") && !p.includes("{"), p);
  const plain = shareText(tr(en), { ...v, word: "normal", n: null });
  ok(plain.includes("Normal, unluckier than 97.5% of players. 31 tries"), plain);
});
check("every English text has a Portuguese one and the other way round", () => {
  const a = Object.keys(en).filter(k => !(k in pt)), b = Object.keys(pt).filter(k => !(k in en));
  ok(!a.length && !b.length, "missing in pt: " + a.join(", ") + "; missing in en: " + b.join(", "));
});

// ----- saved tries
const memory = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
check("a saved try comes back the same", () => {
  const s = makeSave("My ring", "Test ring", { frm: 1, to: 3, evo: 0 }, { "Test ring": { 2: { f: [3, 0, 0, 1, 0], won: 3 } } }, { word: "very", U: 0.02, L: 0.99, tries: 9, avgTries: 5.5, paid: 100, avgCost: 80 }, new Date("2026-12-17T10:00:00Z"));
  const store = memory();
  writeSaves([s], store);
  const back = readSaves(store);
  ok(JSON.stringify(back) === JSON.stringify([s]), JSON.stringify(back));
});
check("broken saved data is dropped", () => {
  const c = cleanSave({ item: "X", sel: { frm: -2, to: "a" }, fails: { X: { 1: { f: [-3, "b", 2, 0, 0], won: 7 }, z: { f: [1] }, 2: "junk", 3: { f: [0, 0, 0, 0, 0] } } }, result: { U: "x", word: "very", paid: 5 }, extra: 1 });
  ok(JSON.stringify(c.fails) === JSON.stringify({ X: { 1: { f: [0, 0, 2, 0, 0] } } }), JSON.stringify(c.fails));
  ok(c.sel.frm === 0 && c.sel.to === 0 && !("extra" in c) && !("U" in c.result) && c.result.paid === 5, JSON.stringify(c));
  ok(cleanSave({ fails: {} }) === null && cleanSave(null) === null, "no item");
  const store = memory();
  store.setItem("vz-luck-saves", "{not json");
  ok(readSaves(store).length === 0, "unreadable");
});
check("at most 50 saved tries: the oldest is dropped", () => {
  let list = [];
  for (let i = 0; i < MAX_SAVES; i++) list = addSave(list, makeSave("t" + i, "X", {}, {}, {}, new Date(2026, 0, 1, 0, i))).list;
  ok(list.length === MAX_SAVES, "50");
  const res = addSave(list, makeSave("new", "X", {}, {}, {}, new Date(2026, 1, 1)));
  ok(res.list.length === MAX_SAVES && res.list[0].name === "new" && res.dropped.length === 1 && res.dropped[0].name === "t0", JSON.stringify(res.dropped.map(s => s.name)));
});

// ----- event and guild bonus
check("bonusOf: only switched-on bonuses count, in percent", () => {
  near(bonusOf({ event: [true, 10], guild: [false, 5] }), 0.10);
  near(bonusOf({ event: [true, 10], guild: [true, 5] }), 0.15);
  near(bonusOf({ event: [false, 10], guild: [false, 5] }), 0);
  near(bonusOf(undefined), 0);
  near(bonusOf({ event: [true, 80], guild: [true, 80] }), 1, 1e-9, "capped at 100%");
});
check("bonus is added to every step's chance and capped at 100%", () => {
  const r = computeChain([item], mats, { ...cfg, bonus: 0.75 }, { frm: 0, to: 3, evo: 0 }, () => ({ picks: blessPlan, pity: {} }));
  const rows = r.segs[0].r.rows;
  near(rows[0].p, 1); near(rows[2].p, 0.95);
  near(rows[2].pk[2], 1, 1e-9, "Handbook adds on top, capped");
});
check("bonus lowers the average cost; no bonus changes nothing", () => {
  const run = b => computeChain([item], mats, { ...cfg, bonus: b }, { frm: 0, to: 3, evo: 0 }, () => ({ picks: blessPlan, pity: {} })).totals.avg.total;
  ok(run(0.1) < run(0), "cheaper with a bonus");
  near(run(0), computeChain([item], mats, cfg, { frm: 0, to: 3, evo: 0 }, () => ({ picks: blessPlan, pity: {} })).totals.avg.total);
});
check("Bad luck steps use the boosted chances", () => {
  const r = computeChain([item], mats, { ...cfg, bonus: 0.1 }, { frm: 0, to: 3, evo: 0 }, () => ({ picks: blessPlan, pity: {} }));
  const s = buildSteps(r, rules)[0].steps;
  near(s[0].p[0], 0.4); near(s[0].p[3], 0.4); near(s[0].p[2], 0.5);
});
check("bonus text exists in both languages", () => {
  for (const k of ["bonus.title", "bonus.event", "bonus.guild", "bonus.pctOf", "bonus.active"]) ok(en[k] && pt[k], k);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
