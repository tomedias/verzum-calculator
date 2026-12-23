// Ranks the Damage tab's steps (lib/damage/steps.js) for one section by Yang per 1%. Pure functions.

import { lineCost } from "../bills.js";
import { SECTIONS } from "./steps.js";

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

// The ranked list as a plan: pick the best next thing (cheapest Yang per 1% for what it adds over what that chain
// has already been taken to), then the best after that, and so on. When a chain's next level is picked straight
// after its last one, the two join into one entry (Dragon God's Warrior M3 → M8 rather than M3 → M5, then M5 → M8);
// once something else comes between, that chain is done showing. entries: every entry, each level of each chain.
function planOrder(entries) {
  const chains = new Map();
  for (const e of entries) {
    const k = e.step.chain || e.step.id;
    if (!chains.has(k)) chains.set(k, []);
    chains.get(k).push(e);
  }
  const base = new Map([...chains.keys()].map(k => [k, { cost: 0, gain: 0 }]));
  // a chain's best next entry over what it has been taken to: { e, per } or null
  const nextOf = k => {
    const b = base.get(k);
    let best = null;
    for (const e of chains.get(k)) {
      if (e.gain <= b.gain + 1e-9) continue;
      const per = Math.max(0, e.cost - b.cost) / (e.gain - b.gain);
      if (!best || per < best.per - 1e-9 || (Math.abs(per - best.per) <= 1e-9 && e.gain > best.e.gain)) best = { e, per };
    }
    return best;
  };
  const shown = new Map(), order = [];
  let last = null;
  const open = new Set();   // chains whose shown entry can still grow (picked last)
  for (;;) {
    let pick = null;
    for (const k of chains.keys()) {
      const n = nextOf(k);
      if (n && (!pick || n.per < pick.per - 1e-9)) pick = { k, ...n };
    }
    if (!pick) break;
    base.set(pick.k, { cost: pick.e.cost, gain: pick.e.gain });
    if (!shown.has(pick.k)) { shown.set(pick.k, pick.e); order.push(pick.k); }
    else if (last === pick.k && open.has(pick.k)) shown.set(pick.k, pick.e);
    if (last !== null && last !== pick.k) open.delete(last);
    if (!shown.has(pick.k) || shown.get(pick.k) === pick.e) open.add(pick.k);
    last = pick.k;
  }
  return order.map(k => shown.get(k));
}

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

// What a step adds in a section (bonus % view): that section's own bonus (monster strength stays in the Monsters
// section), plus average damage and magic/melee attack, which help against every target.
export const gainIn = (step, section) => (step.gain[section] || 0) + (step.gain.avg || 0) + (step.gain.mm || 0);

// Damage view: the bonuses that hit each section's target in the game (each group multiplies, confirmed in game).
// Monsters and Metins are outside dungeons; bosses and dungeons (monsters) are inside one. The page shows two of
// them, Metins and bosses (columnsFor below).
export const TARGETS = {
  monsters: ["mm", "monsters", "avg"],
  metins: ["mm", "monsters", "metins", "avg"],
  bosses: ["mm", "monsters", "bosses", "dungeons", "avg"],
  dungeons: ["mm", "monsters", "dungeons", "avg"],
};
// The columns the page shows for a sort choice. Bonus %: the four sections. Damage: only the two targets a player
// measures damage on, Metins outside dungeons and bosses inside one (the ones every entry's dmg has).
export const DAMAGE_COLUMNS = ["metins", "bosses"];
export const columnsFor = by => (by === "damage" ? DAMAGE_COLUMNS : SECTIONS);
// Attack value from stat points (original game): Warrior and Sura 2 per STR; Ninja (4 STR + 2 DEX) / 3; Shaman
// (4 STR + 2 INT) / 3. who: { cls: 0-3 (-1 any: counted as a Warrior) }.
export function statAttack(g, who = {}) {
  const str = g.str || 0, int = g.int || 0, dex = g.dex || 0, cls = who.cls;
  return cls === 1 ? (4 * str + 2 * dex) / 3 : cls === 3 ? (4 * str + 2 * int) / 3 : 2 * str;
}

// The buffs of each class and skill group at P, per point of the stat that drives them (Verzum's skill calculator;
// which stat is the original game's). [class][group]: [stat, attack per point, monsters % per point, magic/melee %].
const GROUP_BUFFS = [
  [["str", 1.75, 0, 0], ["str", 2.88, 0.1, 0]],          // Warrior: Body (Aura of the Sword), Mental (Strong Body)
  [null, ["dex", 0, 0.075, 0]],                           // Ninja: Dagger (none), Archer (Feather Walk)
  [["int", 1.75, 0, 0], ["int", 1.32, 0.08, 0]],         // Sura: Weapon (Enchanted Blade), Black magic (Dark Protection)
  [["int", 0, 0.075, 0], ["int", 0.58, 0.075, 0.03]],    // Shaman: Dragon (Reflect), Healing (Swiftness, Attack Up)
];
// What stat points add: { attack, monsters (%), mm (%) }. who: { cls, group: 0 or 1 }.
export function statEffects(g, who = {}) {
  const cls = who.cls >= 0 ? who.cls : 0, buff = GROUP_BUFFS[cls][who.group === 1 ? 1 : 0];
  const out = { attack: statAttack(g, { cls }), monsters: 0, mm: 0 };
  if (buff) { const n = g[buff[0]] || 0; out.attack += buff[1] * n; out.monsters += buff[2] * n; out.mm += buff[3] * n; }
  return out;
}
// Hit rating (original game): every hit is multiplied by it; it stops growing once 4 × DEX + 2 × level reaches 540.
export const hitRating = (dex, level) => (Math.min(90, (4 * (dex || 0) + 2 * (level || 1)) / 6) + 210) / 300;

// The average hit with critical hits counted, over a hit that is never critical: a critical hit does
// 2 × (1 + critical attack bonus), as on the Hit damage tab, and its chance stops at 100%. The chance above the
// rule's cap turns into critical attack bonus (rule: { over, per, critDmg }, the game's conversion; none without it).
const critFactor = (chance, bonus, rule) => {
  const c = Math.max(0, chance), p = Math.min(c, 100) / 100;
  const turned = rule && rule.per > 0 && c > rule.over ? Math.floor((c - rule.over) / rule.per) * (rule.critDmg || 0) : 0;
  return 1 + p * (1 + 2 * (bonus + turned) / 100);
};

// How much more damage (%) a gain gives on a target, from the player's current stats (all in %, plus attack and
// stat points): the % bonuses that hit the target multiply; stat points and a plain attack value (gain.attack:
// Leadership's, a mission's) add attack over the player's attack (none counted while no attack is typed), and DEX
// changes the hit rating; the group's buffs at P add their monster strength and magic/melee like any other bonus.
// gain.atkPct ("Attack Value +10%") multiplies the attack. gain.crit and gain.critDmg change the average hit
// (critFactor, from stats.crit and stats.critDmg). gain.speed, attack speed, counts as attack value by the game's
// conversion (rules.speed: { per, over, attack }): that only applies above its cap, so the player is taken to be
// above it already. who: { level, cls, group }; rules: the game's conversions (data.damage.conversions), none
// counted without them.
export function damageGain(stats, gain, target, who = {}, rules = {}) {
  const R = rules || {};
  let f = 1;
  const eff = gain.str || gain.int || gain.dex ? statEffects(gain, who) : null;
  const all = eff ? { ...gain, monsters: (gain.monsters || 0) + eff.monsters, mm: (gain.mm || 0) + eff.mm } : gain;
  for (const k of TARGETS[target]) { const s = (stats && +stats[k]) || 0, g = all[k] || 0; if (g) f *= (100 + s + g) / (100 + s); }
  const sp = R.speed, fromSpeed = sp && sp.per > 0 && +gain.speed ? gain.speed / sp.per * (sp.attack || 0) : 0;
  const atk = (stats && +stats.attack) || 0, more = (+gain.attack || 0) + (eff ? eff.attack : 0) + fromSpeed;
  if (+gain.atkPct) f *= 1 + gain.atkPct / 100;
  if (+gain.crit || +gain.critDmg) {
    const c = (stats && +stats.crit) || 0, b = (stats && +stats.critDmg) || 0;
    f *= critFactor(c + (+gain.crit || 0), b + (+gain.critDmg || 0), R.crit) / critFactor(c, b, R.crit);
  }
  if (atk > 0) {
    if (more) f *= (atk + more) / atk;
    if (eff && gain.dex) { const d = (stats && +stats.dex) || 0; f *= hitRating(d + gain.dex, who.level) / hitRating(d, who.level); }
  }
  return (f - 1) * 100;
}
const SECTION_GAIN = (g, section) => gainIn({ gain: g }, section);
const addGains = list => {
  const g = {};
  for (const s of list) for (const k in s.gain) g[k] = (g[k] || 0) + s.gain[k];
  return g;
};

// rankSection(steps, section, px):
//   ranked: permanent steps that can be done now, cheapest Yang per 1% first; a step whose prerequisites are not
//     done yet comes as a bundle with them (each counted once), costed and gained together.
//   blocked: the same, but something that is not Yang is missing (pet level, class skills…): waitsOn says what.
//   later: needs a higher character level.
//   temporary: buffs, with Yang per 1% and per 1% per hour (null when the duration is unknown).
//   missing: names of items without a price; steps that need them are left out until they have one.
// budget (optional, Yang): entries that cost more go to `over` instead of `ranked`, before each chain keeps its best
// entry, so the best affordable step of a skill or item shows (necklace +3 → +5 instead of +3 → +9).
// opts: { by: "bonus" (Yang per 1% of the bonus, the default) | "damage" (Yang per 1% more damage on the section's
// target), stats: the player's current % (plus attack and stat points), who: { level, cls, group }, rules: the
// game's conversions (see damageGain) }. Every entry also carries dmg: { metins, bosses }, its damage gain on
// Metins outside dungeons and on bosses inside one.
export function rankSection(steps, section, px, budget = 0, opts = {}) {
  const byDamage = opts.by === "damage", stats = opts.stats || {}, who = opts.who || {}, rules = opts.rules || {};
  const measure = g => (byDamage ? damageGain(stats, g, section, who, rules) : SECTION_GAIN(g, section));
  const dmgOf = g => Object.fromEntries(DAMAGE_COLUMNS.map(c => [c, damageGain(stats, g, c, who, rules)]));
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
    if (step.done || !(measure(step.gain) > 0)) continue;
    if (step.kind === "temporary") {
      const c = costOf(step);
      if (c.missing.length) { c.missing.forEach(n => missing.add(n)); continue; }
      const perPct = c.total / measure(step.gain);
      out.temporary.push({ step, cost: c.total, gain: measure(step.gain), perPct, perPctHour: step.hours > 0 ? perPct / step.hours : null, dmg: dmgOf(step.gain) });
      continue;
    }
    const bundle = bundleOf(step);
    let cost = 0, unpriced = false;
    const waitsOn = [];
    for (const s of bundle) {
      const c = costOf(s);
      if (c.missing.length) { unpriced = true; c.missing.forEach(n => missing.add(n)); }
      if (s.kind === "permanent") cost += c.total;
      for (const g of s.gates) if (!gateMet(g)) addGate(waitsOn, g);
    }
    if (unpriced) continue;
    const total = addGains(bundle), gain = measure(total);
    if (!(gain > 0)) continue;
    const entry = { step, bundle, cost, gain, perPct: cost / gain, waitsOn, dmg: dmgOf(total) };
    if (waitsOn.some(g => g.kind !== "level")) out.blocked.push(entry);
    else if (waitsOn.length) out.later.push(entry);
    else out.ranked.push(entry);
  }
  // Array.prototype.sort is stable: equal Yang per 1% keeps the order of `steps`
  if (budget > 0) { out.over = out.ranked.filter(e => e.cost > budget); out.ranked = out.ranked.filter(e => e.cost <= budget); }
  out.ranked = planOrder(out.ranked);
  for (const k of ["over", "blocked", "later"]) out[k] = firstPerChain(out[k].sort((a, b) => a.perPct - b.perPct));
  out.missing = [...missing].sort();
  return out;
}
