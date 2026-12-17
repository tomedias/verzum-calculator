// "What can my budget reach?": how far a given amount of Yang takes the item. Pure functions, no React and no DOM.
//
// The upgrade is played many times (simulate in lib/unlucky.js, with the plan's scrolls, the guarantee numbers,
// level drops, the Noble ramp and any chance bonus), going all the way to the last level of the last item the
// open item can evolve into. For every level we keep what each run had paid when it first got there: stopping at
// that level costs exactly that. From those costs: the average, the cost 9 runs in 10 stay under, and the share
// of runs a budget is enough for.

import { simulate } from "./unlucky.js";

export const BUDGET_RUNS = 6000;
export const SURE = 0.9;   // "9 in 10"
export const EVEN = 0.5;   // "about half the time"

// The cost below which a share q of the sorted costs fall (Infinity when too few runs got there).
export function quantile(sorted, q) {
  if (!sorted.length) return Infinity;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1));
  return sorted[i];
}

// Share of the sorted costs that are at most `budget`.
export function shareWithin(sorted, budget) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (sorted[mid] <= budget) lo = mid + 1; else hi = mid; }
  return sorted.length ? lo / sorted.length : 0;
}

// One row per level the item can get to, in order: { gi, L, evo, sorted, avg, sure }.
// gi: which item of the chain; L: its level; evo: true for the row "evolved into this item" (its +0).
// sorted: what each run had paid on getting there, smallest first; sure: the cost 9 runs in 10 stay under.
export function reachTable(segs, runs = BUDGET_RUNS, seed = 2024) {
  const sim = simulate(segs, null, runs, seed, { reach: true });
  const rows = [];
  segs.forEach((g, gi) => {
    sim.reach[gi].forEach((costs, L) => {
      if (!costs) return;
      const sorted = Float64Array.from(costs).sort();
      let sum = 0, got = 0;
      for (const c of sorted) if (c !== Infinity) { sum += c; got++; }
      rows.push({ gi, L, evo: gi > 0 && L === g.start, sorted, avg: got ? sum / got : Infinity, sure: quantile(sorted, SURE) });
    });
  });
  return rows;
}

// The rows with the budget's chance filled in, and the furthest row reached 9 in 10 times and half the time
// (indexes into rows, -1 for none). Each run pays more the further it goes, so the chance only falls row by row.
export function budgetReach(rows, budget) {
  const out = rows.map(r => ({ ...r, chance: budget > 0 ? shareWithin(r.sorted, budget) : null }));
  let sure = -1, even = -1;
  if (budget > 0) out.forEach((r, i) => { if (r.chance >= SURE) sure = i; if (r.chance >= EVEN) even = i; });
  return { rows: out, sure, even };
}

// The rows worth showing: with a budget, up to the first one it is under 1% likely to reach; without, all of them.
export function shownRows(rows, budget) {
  if (!(budget > 0)) return rows;
  const i = rows.findIndex(r => r.chance < 0.01);
  return i < 0 ? rows : rows.slice(0, i + 1);
}
