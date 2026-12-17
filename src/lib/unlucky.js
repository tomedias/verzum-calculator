// "How unlucky was I?": the maths behind the Bad luck tab. Pure functions, no React and no DOM.
//
// The player types, for each upgrade step, how many times it failed with each scroll, and which scroll made it
// pass. From that this file works out how many times each step had to be passed, how likely that many fails was,
// what the player paid, and (by playing the same upgrade many times) how that compares with other players.

import { nobleRamp, rampTries } from "./logic.js";

// Scroll numbers, as everywhere else: 0 Blessing, 1 War, 2 Handbook, 3 Noble, 4 Magic Stone.
export const NS = 5;
const NOBLE = 3;

// ----- the steps

// Everything needed about each step of the upgrade, read from computeChain's result so the rules live in one place.
// Returns [{ item, r, steps: [step] }], one per item in the chain. A step:
//   j: level it starts from; p[k]: chance with scroll k; pos[k]: scroll k can be used; drop[k]: a fail drops a level;
//   guar[k]: scroll k uses the guarantee; n: fails until guaranteed (0 = none); m: cost of one try without the scroll;
//   c: scroll prices; mats: materials per try; inr: 1 when the step is in the chosen range; plan: the plan's scroll.
export function buildSteps(chainResult, rules) {
  const R = rules || {};
  return chainResult.segs.map(({ item, r }) => {
    const ns = !!item.noScroll;
    const steps = r.rows.map(x => {
      const p = x.p;
      // x.pk already holds any event or guild bonus (see compute in logic.js)
      const pk = ns ? [p, p, p, p, p] : x.pk ? x.pk.slice() : [p, +R.warP || 0, Math.min(1, p + (+R.hb || 0)), p, p];
      const n = !ns && x.pity >= 1 ? x.pity : 0;
      // Noble: +ramp chance after every Noble fail in a row on this level; nobleMax: the most Noble fails one pass can have
      const ramp = ns ? 0 : nobleRamp(R);
      // nobleMax1: the same for a pass after a level drop from above, which starts with 1 fail counted
      const rt = rampTries(pk[3], ramp, n), rt1 = rampTries(pk[3], ramp, n, 1);
      const nobleMax = rt.sure ? rt.most - 1 : n >= 1 ? n : Infinity;
      const nobleMax1 = rt1.sure ? rt1.most - 1 : n >= 1 ? n - 1 : Infinity;
      return {
        ramp, nobleMax, nobleMax1,
        j: x.j,
        p: pk,
        pos: ns ? [true, false, false, false, false] : x.pos.slice(),
        drop: [0, 1, 2, 3, 4].map(k => !ns && k <= 2),
        guar: [0, 1, 2, 3, 4].map(k => !ns && n >= 1 && (k === 3 || (k === 4 && !!R.magicPity))),
        n,
        m: x.m,
        c: r.c.slice(),
        mats: x.mats,
        inr: x.inr,
        plan: ns ? 0 : x.used,
      };
    });
    return {
      item, r, steps, noScroll: ns,
      // a drop-scroll fail at +0 of an evolved item turns it back into the previous item: evolve again
      revertCost: r.prevCost || 0,
      revertMats: item.prev && item.prev.ev ? item.prev.ev[3] : [],
      evo: r.evo,   // the evolution at the end of this item, or null
      start: r.frm, end: r.eff,
    };
  });
}

// ----- reading what was typed

// One step's typed entry: { f: [fails per scroll], won: scroll that passed (optional) }. Bad values count as 0.
export function cleanEntry(e) {
  const f = [0, 0, 0, 0, 0];
  if (e && Array.isArray(e.f)) for (let k = 0; k < NS; k++) { const v = Math.floor(+e.f[k]); f[k] = v > 0 ? v : 0; }
  const won = e && Number.isInteger(e.won) && e.won >= 0 && e.won < NS ? e.won : -1;
  return { f, won };
}

// The scroll that made the step pass: the one picked, else the only scroll with fails, else the plan's scroll.
export function wonScroll(step, entry) {
  if (entry.won >= 0 && step.pos[entry.won]) return entry.won;
  const used = [0, 1, 2, 3, 4].filter(k => entry.f[k] > 0 && step.pos[k]);
  if (used.length === 1) return used[0];
  return step.pos[step.plan] ? step.plan : step.pos.indexOf(true);
}

// How many times each step had to be passed: once if it is in the range, plus once for every fail with a
// drop scroll on the step just above (the item fell back to this step). fails[j] = [fails per scroll].
export function passesNeeded(steps, fails) {
  const S = steps.map(s => s.inr);
  for (let j = steps.length - 2; j >= 0; j--) {
    const up = steps[j + 1], f = fails[j + 1] || [];
    for (let k = 0; k < NS; k++) if (up.drop[k]) S[j] += f[k] || 0;
  }
  return S;
}

// Whether scroll k can fail on a step: it can be used there and its chance is below 100%.
export const canFail = (step, k) => !!step.pos[k] && step.p[k] < 1;

// Of a step's S passes, how many came after a level drop from the step above (each starts with 1 fail counted).
// The first pass is the one in the chosen range; every other pass is a fall back.
export const againPasses = (step, S) => Math.max(0, S - (step.inr ? 1 : 0));

// Fails with guarantee scrolls on a step can be at most n per pass (after n fails in a row, the next is certain),
// and n − 1 on a pass that started with 1 fail counted. again: how many passes started that way.
export const maxGuaranteeFails = (n, passes, again = 0) => n * passes - Math.min(again, passes);

// The fewest guaranteed tries that fit the numbers, when the step passed with a guarantee scroll.
// A pass that ends without the guarantee holds at most n − 1 fails (n − 2 after a drop); reaching it adds 1 more.
export function guaranteedTries(step, f, won, S) {
  if (!step.n || !step.guar[won] || S <= 0) return 0;
  const G = f.reduce((s, v, k) => s + (step.guar[k] ? v : 0), 0);
  const again = againPasses(step, S), first = S - again;
  const free = first * (step.n - 1) + again * Math.max(0, step.n - 2);
  return Math.max(0, Math.min(S, G - free));
}

// ----- chances

// Chance of fewer than `need` successes among tries with the given chances. Built up one try at a time; only the
// counts below `need` are kept, so small results are sums of small numbers and do not round down to 0.
export function chanceFewer(probs, need) {
  if (need <= 0) return 0;
  const dp = new Array(need).fill(0);
  dp[0] = 1;
  for (const p of probs) {
    for (let k = need - 1; k >= 0; k--) dp[k] = dp[k] * (1 - p) + (k > 0 ? dp[k - 1] * p : 0);
  }
  return Math.min(1, dp.reduce((a, b) => a + b, 0));
}

// ----- Noble's rising chance

// One pass of a level with Noble only: the chance of each number of fails before it passes. d[i] = chance of
// exactly i fails. With a guarantee n, d[n] is the chance of reaching the guaranteed try.
// s: fails already counted when the pass starts (1 after a level drop from above).
export function rampFailDist(p, ramp, n, s = 0) {
  const lim = n >= 1 ? Math.max(0, n - s) : Infinity, d = [];
  let S = 1;
  for (let i = 0; i < 100000; i++) {
    if (i >= lim) { d.push(S); break; }
    const pi = Math.min(1, p + ramp * (s + i));
    d.push(S * pi);
    S *= 1 - pi;
    if (pi >= 1 || S < 1e-300) break;
  }
  return d;
}

// True when a step's numbers can be worked out exactly: Noble's chance rises, it made the step pass,
// and no other scroll failed there.
export const nobleOnly = (step, fails, won) =>
  step.ramp > 0 && won === NOBLE && fails.every((v, k) => k === NOBLE || !v);

// Exact chances for F Noble fails over S passes: the first pass starts at 0 fails counted, every pass after a
// level drop from above at 1. U = this many fails or more, L = this many or fewer.
export function nobleChances(step, F, S) {
  const again = againPasses(step, S);
  const d0 = rampFailDist(step.p[NOBLE], step.ramp, step.n, 0), d1 = rampFailDist(step.p[NOBLE], step.ramp, step.n, 1);
  let tot = [1];
  for (let s = 0; s < S; s++) {
    const one = s < S - again ? d0 : d1;
    const next = new Array(tot.length + one.length - 1).fill(0);
    for (let a = 0; a < tot.length; a++) if (tot[a]) for (let b = 0; b < one.length; b++) next[a + b] += tot[a] * one[b];
    tot = next;
  }
  let U = 0, L = 0;
  for (let x = 0; x < tot.length; x++) { if (x >= F) U += tot[x]; if (x <= F) L += tot[x]; }
  return { U: Math.min(1, U), L: Math.min(1, L) };
}

// Noble's chances when other scrolls failed on the same step too: the F Noble fails are spread evenly over the
// S passes, the i-th fail of a pass at p + i × ramp; win: the chance of the passing try after the average fails.
function rampedProbs(step, F, S) {
  const p = step.p[NOBLE], r = step.ramp || 0, fails = [];
  const per = Math.max(1, S);
  for (let s = 0; s < per; s++) {
    const here = Math.floor(F / per) + (s < F % per ? 1 : 0);
    for (let i = 0; i < here; i++) fails.push(Math.min(1, p + r * i));
  }
  return { fails, win: Math.min(1, p + r * (F / per)) };
}

// Chance of at least this many fails before the S-th success. Those are the same as "fewer than S successes in
// every try except the very last one", so: every fail, every success but one (a guaranteed one first, as a pass
// that reached the guarantee ends with it), and the chance of fewer than S successes among them.
// fails: [fails per scroll]; won: the scroll the successes were made with; g: how many of them were guaranteed.
export function chanceAtLeast(step, fails, won, S, g) {
  if (S <= 0) return 1;
  const exact = nobleOnly(step, fails, won) ? nobleChances(step, fails[NOBLE], S) : null;
  if (exact) return exact.U;
  // Noble's chance rises after each fail: spread the Noble fails evenly over the passes, each rising from the start
  const noble = rampedProbs(step, fails[NOBLE] || 0, S);
  const probs = [];
  for (let k = 0; k < NS; k++) {
    if (k === NOBLE && step.ramp > 0) { probs.push(...noble.fails); continue; }
    for (let i = 0; i < fails[k]; i++) probs.push(step.p[k]);
  }
  let normal = S - g, sure = g;
  if (sure > 0) sure--; else normal--;
  const wonP = won === NOBLE && step.ramp > 0 ? noble.win : step.p[won];
  for (let i = 0; i < normal; i++) probs.push(wonP);
  for (let i = 0; i < sure; i++) probs.push(1);
  return chanceFewer(probs, S);
}

// Chance of this many fails or fewer: 1 − the chance of at least one more fail (one more try with the scroll that
// passed). When the guarantee scroll fails are already at their most, nobody can have more: the chance is 1.
export function chanceAtMost(step, fails, won, S, g) {
  if (S <= 0) return 1;
  if (nobleOnly(step, fails, won)) return nobleChances(step, fails[NOBLE], S).L;
  if (step.n && step.guar[won]) {
    const G = fails.reduce((s, v, k) => s + (step.guar[k] ? v : 0), 0);
    if (G >= maxGuaranteeFails(step.n, S, againPasses(step, S))) return 1;
  }
  const more = fails.slice();
  more[won] += 1;
  return 1 - chanceAtLeast(step, more, won, S, Math.min(g, S));
}

// Average fails on a step for one scroll (the simple formulas; the page uses the simulation, which also covers mixes).
export function averageFails(p, n, S) {
  const q = 1 - p;
  if (p >= 1) return 0;
  return n >= 1 ? S * q * (1 - Math.pow(q, n)) / p : S * q / p;
}

// ----- words

// The verdict word from U (chance of a result this bad or worse) and L (this good or better).
export function luckWord(U, L) {
  if (U < 0.001) return "cursed";
  if (U < 0.01) return "extreme";
  if (U < 0.05) return "very";
  if (U < 0.25) return "unlucky";
  if (L < 0.01) return "blessed";
  if (L < 0.05) return "veryLucky";
  if (L < 0.25) return "lucky";
  return "normal";
}
export const UNLUCKY_WORDS = ["unlucky", "very", "extreme", "cursed"];
export const isUnlucky = w => UNLUCKY_WORDS.includes(w);

// "1 in N" for a chance: N rounded, or null when it is under one in a million.
export function oneIn(chance) {
  if (!(chance > 0)) return null;
  if (chance < 1e-6) return null;
  const n = 1 / chance;
  return n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
}

// A share of players as a percentage: one decimal near the ends ("97.5%"), two very near ("99.95%").
export function sharePct(x) {
  const v = Math.max(0, Math.min(1, x)) * 100;
  if (v >= 99.9 && v < 100) return v.toFixed(2).replace(/0$/, "") + "%";
  if (v >= 90 && v < 100) return v.toFixed(1).replace(/\.0$/, "") + "%";
  return Math.round(v) + "%";
}

// ----- the player's own upgrade

// input: { item name: { level: entry } }. Returns, per item, per step: the cleaned fails, the passing scroll, passes,
// guaranteed tries, tries, the chances U and L, whether the numbers are possible, and the totals the player paid.
export function analyse(segs, input) {
  let paid = 0, tries = 0, fails = 0, impossible = 0;
  const mats = {}, scrolls = [0, 0, 0, 0, 0];
  const addMats = (list, a) => { for (const [i, q] of list) mats[i] = (mats[i] || 0) + a * q; };
  const out = segs.map((g, gi) => {
    const typed = (input && input[g.item.n]) || {};
    const entries = g.steps.map(s => cleanEntry(typed[s.j]));
    // a box for a scroll that cannot be used there, or that cannot fail (a 100% chance), does not count
    entries.forEach((e, j) => { for (let k = 0; k < NS; k++) if (!canFail(g.steps[j], k)) e.f[k] = 0; });
    const S = passesNeeded(g.steps, entries.map(e => e.f));
    const rows = g.steps.map((s, j) => {
      const e = entries[j], won = wonScroll(s, e), pass = S[j];
      const g0 = guaranteedTries(s, e.f, won, pass);
      const nf = e.f.reduce((a, b) => a + b, 0);
      // impossible numbers: fails where the chance is 100%, fails on a step never reached, too many guarantee fails
      const G = e.f.reduce((a, v, k) => a + (s.guar[k] ? v : 0), 0);
      const sure = [0, 1, 2, 3, 4].some(k => e.f[k] > 0 && s.p[k] >= 1);
      // also too many Noble fails: its rising chance reaches 100% after nobleMax fails in a row
      const again = againPasses(s, pass), nobleMost = s.nobleMax * (pass - again) + s.nobleMax1 * again;
      const tooMany = (s.n >= 1 && G > maxGuaranteeFails(s.n, pass, again)) || (s.ramp > 0 && e.f[NOBLE] > nobleMost);
      const unreached = pass === 0 && nf > 0;
      const bad = sure ? "sure" : tooMany ? "tooMany" : unreached ? "unreached" : "";
      if (bad) impossible++;
      const t = e.f.slice();
      t[won] += pass - g0;
      const nt = nf + pass;
      let cost = g0 * (s.m + s.c[0]);
      for (let k = 0; k < NS; k++) cost += t[k] * (s.m + s.c[k]);
      if (pass > 0) {
        paid += cost; tries += nt; fails += nf;
        addMats(s.mats, nt);
        for (let k = 0; k < NS; k++) scrolls[k] += t[k];
        scrolls[0] += g0;
      }
      const U = bad ? 1 : chanceAtLeast(s, e.f, won, pass, g0);
      const L = bad ? 1 : chanceAtMost(s, e.f, won, pass, g0);
      // maxG / maxNoble: the most guarantee-scroll / Noble fails this step can hold, for the "too many" note
      const maxG = s.n >= 1 ? maxGuaranteeFails(s.n, pass, again) : Infinity;
      const nobleOver = s.ramp > 0 && e.f[NOBLE] > nobleMost && nobleMost < maxG;
      return { j: s.j, f: e.f, won, wonSet: e.won >= 0, S: pass, g: g0, maxG, maxNoble: nobleMost, nobleOver, fails: nf, tries: nt, perScroll: t, cost, U, L, bad, show: s.inr > 0 || pass > 0 || nf > 0 };
    });
    // turn-backs at +0: drop-scroll fails on the first step of an evolved item
    const reverts = g.revertCost > 0 ? g.steps[0].drop.reduce((a, d, k) => a + (d ? entries[0].f[k] : 0), 0) : 0;
    if (reverts) { paid += reverts * g.revertCost; scrolls[0] += reverts; addMats(g.revertMats, reverts); }
    if (g.evo && gi < segs.length - 1) { paid += g.evo.m + g.evo.cu; scrolls[0] += 1; addMats(g.evo.mats, 1); }
    return { rows, reverts };
  });
  // impossible: how many steps hold numbers that cannot happen; while there are any, there is no result to show
  return { segs: out, paid, tries, fails, mats, scrolls, impossible };
}

// ----- other players: play the same upgrade many times

// A small random generator with a fixed start, so the same input always gives the same answer.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Plays the upgrade `runs` times. On each step a try uses each scroll in the same proportion as the player's own
// tries there (or the passing scroll on a step the player never tried). Guarantees, level drops, turn-backs at +0
// and evolutions work as in the game. Returns the cost of every run and the averages.
// mine: analyse()'s result (for the proportions); runs and seed are optional.
// opt.reach: also record, per run, what had been paid when the item first got to each level (see lib/budget.js).
// reach[gi][L] is a Float64Array of runs (Infinity when a run never got there); levels before the start stay null.
export function simulate(segs, mine, runs = 20000, seed = 12345, opt = {}) {
  const rnd = mulberry32(seed);
  const reach = opt.reach ? segs.map((g, gi) => g.steps.map((_, L) => null).concat([null]).map((_, L) =>
    L > g.start || (gi > 0 && L === g.start) ? new Float64Array(runs).fill(Infinity) : null)) : null;
  const plans = segs.map((g, gi) => g.steps.map((s, j) => {
    const row = mine && mine.segs[gi] && mine.segs[gi].rows[j];
    let w = row && row.S > 0 ? row.perScroll.slice() : [0, 0, 0, 0, 0];
    if (row && row.S > 0 && row.g) w[row.won] += row.g;
    let total = w.reduce((a, b) => a + b, 0);
    if (!total) { w = [0, 0, 0, 0, 0]; w[row ? row.won : (s.pos[s.plan] ? s.plan : 0)] = 1; total = 1; }
    const cum = []; let acc = 0;
    for (let k = 0; k < NS; k++) { acc += (s.pos[k] ? w[k] : 0) / total; cum.push(acc); }
    return cum;
  }));
  const costs = new Float64Array(runs);
  const sumTries = segs.map(g => g.steps.map(() => 0)), sumFails = segs.map(g => g.steps.map(() => 0));
  const scrolls = [0, 0, 0, 0, 0];
  const sumReverts = segs.map(() => 0);
  let allTries = 0, capped = 0;
  const LIMIT = 1e6;
  for (let run = 0; run < runs; run++) {
    let cost = 0, n = 0;
    for (let gi = 0; gi < segs.length; gi++) {
      // cnt: fails counted toward each level's guarantee. A guarantee-scroll fail adds 1; a fail that drops the
      // item sets that level's count to 0 and adds 1 to the level below. Each counted fail gives Noble +s.ramp.
      const g = segs[gi], st = g.steps, cnt = new Array(st.length).fill(0);
      let L = g.start, top = g.start;
      if (reach && gi > 0 && n < LIMIT) reach[gi][L][run] = cost;   // just evolved into this item
      while (L < g.end && n < LIMIT) {
        if (reach && L > top) { top = L; reach[gi][L][run] = cost; }
        const s = st[L], cum = plans[gi][L];
        const x = rnd() * cum[NS - 1];
        let k = 0;
        while (k < NS - 1 && x >= cum[k]) k++;
        n++; sumTries[gi][L]++; allTries++;
        if (s.guar[k] && s.n >= 1 && cnt[L] >= s.n) {   // the guaranteed try, paid with a Blessing Scroll
          cost += s.m + s.c[0]; scrolls[0]++; cnt[L] = 0; L++;
          continue;
        }
        cost += s.m + s.c[k]; scrolls[k]++;
        const pk = k === NOBLE && s.ramp > 0 ? Math.min(1, s.p[k] + s.ramp * cnt[L]) : s.p[k];
        if (rnd() < pk) { cnt[L] = 0; L++; continue; }
        sumFails[gi][L]++;
        if (s.guar[k] || k === NOBLE) cnt[L]++;   // Noble fails count even without a guarantee, for its +ramp
        if (s.drop[k]) {
          cnt[L] = 0;
          if (L > 0) { L--; cnt[L]++; }
          else if (g.revertCost > 0) { cost += g.revertCost; scrolls[0]++; sumReverts[gi]++; }
        }
      }
      if (reach && L > top) reach[gi][L][run] = cost;
      if (g.evo && gi < segs.length - 1) { cost += g.evo.m + g.evo.cu; scrolls[0]++; }
    }
    if (n >= LIMIT) capped++;
    costs[run] = cost;
  }
  let sum = 0;
  for (let i = 0; i < runs; i++) sum += costs[i];
  const avgTries = sumTries.map(a => a.map(v => v / runs)), avgFails = sumFails.map(a => a.map(v => v / runs));
  // average materials: tries × materials per try, turn-backs and evolutions
  const mats = {};
  const addMats = (list, a) => { for (const [i, q] of list) mats[i] = (mats[i] || 0) + a * q; };
  segs.forEach((g, gi) => {
    g.steps.forEach((s, j) => addMats(s.mats, avgTries[gi][j]));
    if (sumReverts[gi]) addMats(g.revertMats, sumReverts[gi] / runs);
    if (g.evo && gi < segs.length - 1) addMats(g.evo.mats, 1);
  });
  return {
    runs, costs, avgCost: sum / runs, avgTries, avgFails, totalTries: allTries / runs,
    scrolls: scrolls.map(v => v / runs), mats, capped, reach,
  };
}

// Where the player's cost sits among the simulated runs: U = share costing as much or more, L = as much or less.
export function compareCost(costs, paid) {
  const eps = Math.max(0.5, Math.abs(paid) * 1e-9);
  let ge = 0, le = 0;
  for (let i = 0; i < costs.length; i++) { if (costs[i] >= paid - eps) ge++; if (costs[i] <= paid + eps) le++; }
  return { U: ge / costs.length, L: le / costs.length, none: ge === 0 };
}

// The text "Copy my result" puts on the clipboard. t(key, vars) is the translation function.
export function shareText(t, v) {
  return t(v.lucky ? "luck.shareTextLucky" : "luck.shareText", {
    item: v.item, from: v.from, to: v.to, word: t("luck.word." + v.word), pct: v.pct,
    odds: v.n ? " (" + t("luck.oneIn", { n: v.n }) + ")" : "", tries: v.tries, avg: v.avg, short: v.short, link: v.link,
  });
}
