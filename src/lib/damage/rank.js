// Ranks the Damage tab's steps (lib/damage/steps.js) for one section by Yang per 1%. Pure functions.

import { lineCost } from "../bills.js";

// What a step costs at the current prices, and the items in it that have no price (they would make it look free).
export function stepCost(step, px) {
  let total = 0;
  const missing = [];
  for (const l of step.lines) {
    total += (l.mult === undefined ? 1 : l.mult) * lineCost(l, px);
    for (const [n] of l.items) if (n !== "Yang" && !(px(n) > 0) && !missing.includes(n)) missing.push(n);
  }
  return { total, missing };
}

const gateMet = g => (g.need === true ? g.have === true : g.have >= g.need);
// One gate per kind: the highest need ("level 90", not "level 90, level 85, …"). Text gates stay apart.
const addGate = (list, g) => {
  const i = list.findIndex(x => x.kind === g.kind && x.kind !== "text");
  if (i < 0) list.push(g);
  else if (typeof g.need === "number" && g.need > list[i].need) list[i] = g;
};
// Keeps the first (cheapest) entry of each chain: the best level of a skill, not every level of it.
const firstPerChain = list => {
  const seen = new Set();
  return list.filter(e => { const k = e.step.chain || e.step.id; if (seen.has(k)) return false; seen.add(k); return true; });
};

// A bundle as runs: the levels of one chain joined, in the order the chains first appear.
// Returns [{ from: step, to: step, count }]; from and to are the lowest and highest level in the bundle.
export function bundleRuns(bundle) {
  const runs = new Map();
  const ord = s => (s.labelArgs && typeof s.labelArgs.lv === "number" ? s.labelArgs.lv : 0);
  // equipment: each item of the evolution chain is a run of its own, and a transmutation stands alone
  const key = s => (s.system === "equip" ? s.id.replace(/:\d+$/, "") : s.chain || s.id);
  for (const s of bundle) {
    const k = key(s), r = runs.get(k);
    if (!r) runs.set(k, { from: s, to: s, count: 1 });
    else { r.count++; if (ord(s) < ord(r.from)) r.from = s; if (ord(s) > ord(r.to)) r.to = s; }
  }
  return [...runs.values()];
}

// How an equipment entry is titled. With a transmutation in it, by the last one, where the player ends up
// ("Transmute Heaven's tear earrings into Soul crystal earrings": that is the upgrade), returned as { transmute, to, rest } (to: the new item's level reached after it, 0 for none). Otherwise as one range of its
// own item: "Soul crystal necklace +3 → +9" rather than its last step ("+8 → +9"), returned as { name, from, to, rest }.
// rest: the bundle's other steps, to list as included. null for anything that is not equipment.
export function equipRange(entry) {
  const st = entry.step;
  if (st.system !== "equip") return null;
  const tr = entry.bundle.filter(s => s.system === "equip" && s.labelArgs.next).sort((a, b) => b.labelArgs.lv - a.labelArgs.lv)[0];
  if (tr) {
    // the new item's own upgrades after it go into the title too: "… into Soul crystal earrings +2" (to: 0 for none)
    const after = entry.bundle.filter(s => s.system === "equip" && s.labelArgs.to !== undefined && s.labelArgs.name === tr.labelArgs.next);
    const to = after.length ? Math.max(...after.map(s => s.labelArgs.to)) : 0;
    return { transmute: tr, to, rest: entry.bundle.filter(s => s !== tr && !after.includes(s)) };
  }
  if (st.labelArgs.to === undefined) return null;
  const same = entry.bundle.filter(s => s.system === "equip" && s.labelArgs.to !== undefined && s.labelArgs.name === st.labelArgs.name);
  const from = Math.min(...same.map(s => s.labelArgs.from));
  return { name: st.labelArgs.name, from, to: st.labelArgs.to, rest: entry.bundle.filter(s => !same.includes(s)) };
}

// A passive, pet skill or mount skill entry that climbs several levels, as one range from the player's level:
// "Brave warrior M4 → G1" rather than its last level with "M5 → M10" listed as included. Returns
// { from, to, rest } (level numbers as the steps count them; rest: the bundle's other steps), or null.
const RANGED = new Set(["passive", "pet", "mount"]);
export function levelRange(entry) {
  const st = entry.step;
  if (!RANGED.has(st.system) || typeof st.labelArgs.lv !== "number") return null;
  const same = entry.bundle.filter(s => s.chain === st.chain);
  if (same.length < 2) return null;
  return { from: Math.min(...same.map(s => s.labelArgs.lv)) - 1, to: st.labelArgs.lv, rest: entry.bundle.filter(s => !same.includes(s)) };
}

// What a step adds in a section. Monster strength also works on bosses and Metin stones (confirmed in game), so it
// counts in those two sections as well; dungeons stay on their own.
const ALSO_MONSTERS = new Set(["bosses", "metins"]);
export const gainIn = (step, section) => (step.gain[section] || 0) + (ALSO_MONSTERS.has(section) ? step.gain.monsters || 0 : 0);

// rankSection(steps, section, px):
//   ranked: permanent steps that can be done now, cheapest Yang per 1% first; a step whose prerequisites are not
//     done yet comes as a bundle with them (each counted once), costed and gained together.
//   blocked: the same, but something that is not Yang is missing (pet level, class skills…): waitsOn says what.
//   later: needs a higher character level.
//   temporary: buffs, with Yang per 1% and per 1% per hour (null when the duration is unknown).
//   missing: names of items without a price; steps that need them are left out until they have one.
// budget (optional, Yang): entries that cost more go to `over` instead of `ranked`, before each chain keeps its best
// entry, so the best affordable step of a skill or item shows (necklace +3 → +5 instead of +3 → +9).
export function rankSection(steps, section, px, budget = 0) {
  const byId = new Map(steps.map(s => [s.id, s]));
  const costs = new Map();
  const costOf = s => { if (!costs.has(s.id)) costs.set(s.id, stepCost(s, px)); return costs.get(s.id); };
  const missing = new Set();
  const out = { ranked: [], over: [], blocked: [], later: [], temporary: [], missing: [] };

  const bundleOf = step => {
    const seen = new Set(), list = [];
    const visit = s => {
      if (!s || seen.has(s.id) || s.done) return;
      seen.add(s.id); list.push(s);
      for (const r of s.requires) visit(byId.get(r));
    };
    visit(step);
    return list;
  };

  for (const step of steps) {
    if (step.done || !(gainIn(step, section) > 0)) continue;
    if (step.kind === "temporary") {
      const c = costOf(step);
      if (c.missing.length) { c.missing.forEach(n => missing.add(n)); continue; }
      const perPct = c.total / gainIn(step, section);
      out.temporary.push({ step, cost: c.total, perPct, perPctHour: step.hours > 0 ? perPct / step.hours : null });
      continue;
    }
    const bundle = bundleOf(step);
    let cost = 0, gain = 0, unpriced = false;
    const waitsOn = [];
    for (const s of bundle) {
      const c = costOf(s);
      if (c.missing.length) { unpriced = true; c.missing.forEach(n => missing.add(n)); }
      if (s.kind === "permanent") cost += c.total;
      gain += gainIn(s, section);
      for (const g of s.gates) if (!gateMet(g)) addGate(waitsOn, g);
    }
    if (unpriced) continue;
    const entry = { step, bundle, cost, gain, perPct: cost / gain, waitsOn };
    if (waitsOn.some(g => g.kind !== "level")) out.blocked.push(entry);
    else if (waitsOn.length) out.later.push(entry);
    else out.ranked.push(entry);
  }
  // Array.prototype.sort is stable: equal Yang per 1% keeps the order of `steps`
  if (budget > 0) { out.over = out.ranked.filter(e => e.cost > budget); out.ranked = out.ranked.filter(e => e.cost <= budget); }
  for (const k of ["ranked", "over", "blocked", "later"]) out[k] = firstPerChain(out[k].sort((a, b) => a.perPct - b.perPct));
  out.missing = [...missing].sort();
  return out;
}
