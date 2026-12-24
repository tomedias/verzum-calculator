// The Damage tab's steps: every single thing a player can do next for more damage against monsters, Metin stones,
// bosses or in dungeons, built from the site's own data (`extra`), the wiki-only numbers and
// crafting recipes (`damage`), all from the database, and what the player says they have (settings.ext). Pure functions, no React and no DOM.
//
// A step: { id, system, chain, label, labelArgs, gain: { section: % }, lines: [bill lines], requires: [step ids],
//   gates: [{ kind, need, have }], note?, kind: "permanent" | "temporary", hours?, done }.
// chain groups the levels of one thing (a skill, the biologist, a rank…); gain is what the step adds on top of the previous one. lines are priced with priceOf (lib/bills.js).
// requires are other steps (paid in Yang, ranked as a bundle); gates are not Yang (level, pet level, class skills…).

import { bookPassiveLines, priceOf } from "../bills.js";
import { missionPlan } from "../biology.js";
import { computeChain, evoChain, bonusOf } from "../logic.js";
import { effectivePity } from "../pity.js";

// What one of an item costs: its crafting recipe when there is one (damage.recipes), else the item itself.
const itemLine = (recipes, name) => (recipes[name] ? { ...recipes[name] } : { yang: 0, items: [[name, 1]] });

// bonuses that are a plain number, not a percentage: an attack value, attack speed and the four stats
const STAT_POINTS = new Set(["attack", "speed", "str", "int", "dex", "vit"]);
export const SECTIONS = ["monsters", "metins", "bosses", "dungeons"];
// The sections (and stats) a bonus map has something for, in this order: the database does not keep the order of an
// object's keys. Ones the page does not know come last.
const BONUS_ORDER = [...SECTIONS, "avg", "mm", "atkPct", "attack", "speed", "crit", "critDmg", "str", "int", "dex", "vit"];
export const bonusSections = gain => BONUS_ORDER.filter(k => k in gain).concat(Object.keys(gain).filter(k => !BONUS_ORDER.includes(k)).sort());
// How one of those reads on a tile or in a tooltip: the text key of its name (the four sections have short names of
// their own, everything else is named as in "Your bonuses now") and its unit: stat points (Strength +12) and an
// attack value (+50) are no percentage.
export const gainLabel = key => ({ key: (SECTIONS.includes(key) ? "dmg.sec." : "dmg.stat.") + key, unit: STAT_POINTS.has(key) ? "" : "%" });
export const SKILL_MASTER_LEVEL = 103;   // the Skill Master set opens at this level (from the game, not on the wiki)

// Which of the four sections a bonus text is about, or null; "mm" (magic/melee attack) and "avg" (average damage)
// help against every target, and so do the ones only the damage view counts (lib/damage/rank.js damageGain):
// "attack", an attack value as a plain number ("Attack Value +50", "Attack value (PvM) +50"), over the player's
// attack; "atkPct", a percentage of it ("Attack Value +10%"); "speed", attack speed, which the game turns into
// attack value; "crit" and "critDmg", the chance of a critical hit and the critical attack bonus.
// All races (PvP), half-humans, elements, Razador/Nemere, piercing hits and defence never count.
export function sectionOf(text) {
  const s = String(text || "");
  if (/all races|half|element|razador|nemere|defen/i.test(s)) return null;
  if (/magic\/melee attack/i.test(s)) return "mm";
  if (/^\s*average damage/i.test(s)) return "avg";
  if (/^\s*attack value(\s*\(pvm\))?\s*\+?\s*\d+(\.\d+)?\s*$/i.test(s)) return "attack";
  if (/^\s*attack value\s*\+?\s*\d+(\.\d+)?\s*%/i.test(s)) return "atkPct";
  if (/^\s*attack speed\b/i.test(s)) return "speed";
  if (/^\s*chance of critical hit\b/i.test(s)) return "crit";
  if (/^\s*critical attack bonus\b/i.test(s)) return "critDmg";
  // the four stats as points ("Strength +12"), never the "Strength against …" bonuses
  const stat = s.match(/^\s*(strength|intelligence|dexterity|vitality)\s*[+-]?\s*\d/i);
  if (stat) return { strength: "str", intelligence: "int", dexterity: "dex", vitality: "vit" }[stat[1].toLowerCase()];
  if (/against monsters|monster power/i.test(s)) return "monsters";
  if (/against metin/i.test(s)) return "metins";
  if (/against (open-world )?bosses|boss power/i.test(s)) return "bosses";
  if (/in dungeons/i.test(s)) return "dungeons";
  return null;
}

// "+3%" -> 3, "0.5%" -> 0.5, no percentage -> 0.
export function pctOf(text) {
  const m = String(text || "").match(/([\d.]+)\s*%/);
  return m ? +m[1] : 0;
}

// "Attack Value +50" -> 50, "Strength +12" -> 12, "Attack Speed +5%" -> 5: the number a plain bonus ends with.
export function plainOf(text) {
  const m = String(text || "").match(/(\d+(?:\.\d+)?)\s*%?\s*$/);
  return m ? +m[1] : 0;
}

const gainOf = texts => {
  const g = {};
  for (const t of texts) { const s = sectionOf(t); if (s) g[s] = (g[s] || 0) + (STAT_POINTS.has(s) ? plainOf(t) : pctOf(t)); }
  return g;
};
const ext = settings => settings.ext || {};
// The attack the damage view counts over: the middle of the range the character window shows ("2,300 - 2,714").
// With one end only, that end; with nothing typed, 0.
export const attackMiddle = (lo, hi) => { const a = +lo > 0 ? +lo : 0, b = +hi > 0 ? +hi : 0; return a && b ? (a + b) / 2 : a || b; };
const levelGate = (need, have) => ({ kind: "level", need, have });

// Skill levels 1..10 of a pet or mount skill. key: "pet" or "mount"; state: [[current, target], ...].
function skillSteps(key, skills, state, extraGate, firstRequires) {
  const out = [];
  skills.forEach((sk, i) => {
    const sec = sectionOf(sk.bonus);
    if (!sec) return;
    const have = (state[i] && state[i][0]) || 0;
    sk.levels.forEach((lv, k) => {
      const L = k + 1, prev = k ? pctOf(sk.levels[k - 1].value) : 0;
      out.push({
        id: `${key}:${i}:${L}`, system: key, chain: `${key}:${i}`, label: key === "pet" ? "dmg.step.petSkill" : "dmg.step.mountSkill", labelArgs: { name: sk.name, lv: L },
        gain: { [sec]: pctOf(lv.value) - prev }, lines: [lv],
        requires: L > 1 ? [`${key}:${i}:${L - 1}`] : firstRequires(sk),
        gates: extraGate(sk), kind: "permanent", done: have >= L,
      });
    });
  });
  return out;
}

// Steps from the systems the site already has: pet skills and skins, mount levels and skills, the biologist,
// the book passives and the passive sets.
export function existingSteps(extra, damage, settings) {
  const E = ext(settings), px = priceOf(settings), level = E.level || 1, out = [];

  // pet: skills unlock at a pet level (not paid in Yang here: the pet levels up by playing)
  out.push(...skillSteps("pet", extra.skills, E.skills || [], sk => [{ kind: "petLevel", need: sk.unlock, have: E.petLevel || 1 }], () => []));

  // pet skins: one-off; the boss kills they need are a note, the page cannot check them. Above the skin's level
  // limit without the kills the price doubles: the Pet tab's "Double price" tick (skins[i][1]) says so.
  extra.skins.forEach((sk, i) => {
    const double = !!(sk.limit && E.skins && E.skins[i] && E.skins[i][1]);
    const gain = gainOf([sk.bonus]);
    if (!Object.keys(gain).length) return;
    out.push({
      id: `skin:${i}`, system: "skin", chain: `skin:${i}`, label: "dmg.step.skin", labelArgs: { name: sk.name },
      gain, lines: [{ yang: sk.yang || 0, items: sk.items || [], mult: double ? 2 : 1 }], requires: [],
      gates: [], note: sk.kills ? { kills: sk.kills[0], boss: sk.kills[1] } : undefined,
      kind: "permanent", done: !!(E.ownSkins && E.ownSkins[i]),
    });
  });

  // mount levels: no bonus of their own, but skills unlock at them. Level N is reached with the medals of
  // levels[N-2], plus the evolution at level N-1 (an evolution is what takes a mount past its level).
  const M = extra.mount, mountLv = (E.mount && E.mount.lv && E.mount.lv[0]) || 1;
  for (let N = 2; N <= M.levels.length + 1; N++) {
    const lines = [{ yang: 0, items: [M.levels[N - 2]] }];
    for (const e of M.evo) if (e.level === N - 1) lines.push(e);
    out.push({
      id: `mount:lv:${N}`, system: "mount", chain: "mount:lv", label: "dmg.step.mountLevel", labelArgs: { lv: N },
      gain: {}, lines, requires: N > 2 ? [`mount:lv:${N - 1}`] : [], gates: [], kind: "permanent", done: mountLv >= N,
    });
  }
  out.push(...skillSteps("mount", M.skills, (E.mount && E.mount.skills) || [], () => [], sk => (sk.unlock > 1 ? [`mount:lv:${sk.unlock}`] : [])));

  // biologist: missions in order; the one in progress counts the items already handed in
  const bio = E.bio || { from: 0, done: 0 };
  extra.biology.forEach((m, i) => {
    const gain = gainOf(m.reward);
    out.push({
      id: `bio:${i}`, system: "bio", chain: "bio", label: "dmg.step.bio", labelArgs: { lv: m.level },
      gain, lines: missionPlan(m, { done: i === bio.from ? bio.done : 0, timer: bio.timer, event: bio.event }, px).lines,
      requires: i ? [`bio:${i - 1}`] : [], gates: [levelGate(m.level, level)], kind: "permanent", done: i < (bio.from || 0),
    });
  });

  // book passives: every level index 1..40 is a step. What each gives is in damage.passives (section bonuses, or
  // "attack": Leadership's attack value, which counts in the damage view); a passive with nothing there still has
  // its levels as steps, because the Passive Master set needs them at P
  for (const p of extra.passives4) {
    const table = damage.passives[p.key] || {}, have = (E[p.key] && E[p.key][0]) || 0;
    for (let L = 1; L <= 40; L++) {
      const gain = {};
      for (const sec in table) { const d = table[sec][L] - table[sec][L - 1]; if (d > 0) gain[sec] = d; }
      out.push({
        id: `passive:${p.key}:${L}`, system: "passive", chain: `passive:${p.key}`, label: "dmg.step.passive", labelArgs: { name: p.name, lv: L },
        gain, lines: bookPassiveLines(p, L - 1, L, extra, px), requires: L > 1 ? [`passive:${p.key}:${L - 1}`] : [],
        gates: [], kind: "permanent", done: have >= L,
      });
    }
  }

  // passive sets. Passive Master follows the passive levels; Herbalist and Blessing of the Sea are made of their
  // permanent items (perm:… steps, see newSteps), so only the missing ones are paid; Skill Master is ticked by the
  // player (ext.sets) and opens at level 103 (from the game, not on the wiki).
  // its needs are listed in the passives' own order, not in the order of the object's keys
  const passiveAt = k => { const i = extra.passives4.findIndex(p => p.key === k); return i < 0 ? extra.passives4.length : i; };
  damage.sets.forEach((s, i) => {
    const needs = s.needs || {}, items = s.items || [];
    const requires = Object.keys(needs).sort((a, b) => passiveAt(a) - passiveAt(b)).map(k => `passive:${k}:${needs[k]}`).concat(items.map(n => `perm:${n}`));
    const gates = s.needsText ? [{ kind: "text", need: s.needsText, have: false }, levelGate(SKILL_MASTER_LEVEL, level)] : [];
    const done = s.needsText ? !!(E.sets && E.sets[s.name])
      : Object.entries(needs).every(([k, L]) => ((E[k] && E[k][0]) || 0) >= L) && items.every(n => !!(E.perms && E.perms[n]));
    out.push({
      id: `set:${i}`, system: "set", chain: `set:${i}`, label: "dmg.step.set", labelArgs: { name: s.name },
      gain: { ...s.gain }, lines: [], requires, gates, kind: "permanent", done,
    });
  });
  return out;
}

// Steps for the systems only the wiki has: rank, permanent items and temporary buffs. The Buffi love items and
// guild skills are left out: they do not depend on the player alone.
export function newSteps(damage, settings) {
  const E = ext(settings), out = [];

  // rank: only one rank bonus is active, so each rank adds what it gives over the one before.
  // Fruits are counted from the start of the rank's band (20,000 points for Heroic).
  const rank = E.rank || 0;
  damage.rank.forEach((r, i) => {
    out.push({
      id: `rank:${i}`, system: "rank", chain: "rank", label: "dmg.step.rank", labelArgs: { name: r.name },
      gain: { monsters: r.gain.monsters - (i ? damage.rank[i - 1].gain.monsters : 0) },
      lines: [{ ...r.fruit, mult: r.fruits }], requires: i ? [`rank:${i - 1}`] : [], gates: [],
      kind: "permanent", done: rank > i,
    });
  });

  // permanent boost items, bought once: gain is what each adds over its free Bronze version (see fetch-damage.ps1)
  const perms = E.perms || {};
  for (const x of permanentItems(damage)) {
    out.push({
      id: `perm:${x.name}`, system: "perm", chain: `perm:${x.name}`, label: "dmg.step.item", labelArgs: { name: x.name },
      gain: { ...x.gain }, lines: [itemLine(damage.recipes, x.name)], requires: [], gates: [],
      kind: "permanent", done: !!perms[x.name],
    });
  }

  // temporary buffs: never in the permanent ranking
  damage.temporary.forEach((b, i) => {
    out.push({
      id: `temp:${i}`, system: "temp", chain: `temp:${i}`, label: "dmg.step.item", labelArgs: { name: b.name },
      gain: { [b.section]: b.pct }, lines: [itemLine(damage.recipes, b.name)], requires: [], gates: [],
      kind: "temporary", hours: b.hours, done: false,
    });
  });
  return out;
}

// Every permanent item the page knows: those that give damage (damage.permanent, with what each adds over its
// free Bronze version) and the other items of the Herbalist and Blessing of the Sea sets (no damage of their own).
// [{ name, vnum, gain, sets: [set names] }], in game order: dragon god items, the strikes, dews, potions, fish.
// An item's name as a small tile shows it: without the note in brackets at its end ("Red dew (Permanent)" is
// "Red dew"; the tiles sit under a heading that already says they are the permanent ones).
export const tileName = name => String(name).replace(/\s*\([^()]*\)\s*$/, "");
export function permanentItems(damage) {
  const list = (damage.permanent || []).map(x => ({ name: x.name, vnum: x.vnum, gain: { ...x.gain }, sets: [] }));
  const ref = [];
  for (const s of damage.sets) for (const n of s.items || []) {
    ref.push(n);
    let x = list.find(y => y.name === n);
    if (!x) list.push(x = { name: n, vnum: (damage.itemVnums || {})[n] || 0, gain: {}, sets: [] });
    x.sets.push(s.name);
  }
  const kind = x => (/dragon god/i.test(x.name) ? 0 : /strike/i.test(x.name) ? 1 : /dew/i.test(x.name) ? 2 : /potion/i.test(x.name) ? 3 : /fish/i.test(x.name) ? 4 : 5);
  const at = x => { const i = ref.indexOf(x.name); return i < 0 ? ref.length : i; };
  return list.sort((a, b) => kind(a) - kind(b) || at(a) - at(b) || a.name.localeCompare(b.name));
}

// ----- equipment: the item the player has in each slot, upgraded to each next level that raises a section bonus
// (levels that add nothing are passed through) and then transmuted into the next item of its evolution chain.
// Never another item to buy.
export const EQUIP_SLOTS = [
  { slot: "helmet", cat: "Helmet" }, { slot: "armour", cat: "Armour" }, { slot: "shield", cat: "Shield" },
  { slot: "earrings", cat: "Earrings" }, { slot: "bracelet", cat: "Bracelet" }, { slot: "necklace", cat: "Necklace" },
  { slot: "belt", cat: "Belts" }, { slot: "shoes", cat: "Shoes" },
];

// The four classes, in the order of the wiki tooltip's "classes" list. -1 means none chosen.
export const CLASSES = ["Warrior", "Ninja", "Sura", "Shaman"];

// Whether class number cls may wear the item (damage.equipClasses, from the wiki). Unknown items, or no class
// chosen, are allowed.
export function canWear(damage, name, cls) {
  const c = damage.equipClasses && damage.equipClasses[name];
  return !(cls >= 0) || !c || !!c[cls];
}

// ----- the weapon: its own slot of the equipment window (ext.weapon: the item, its level and the average damage %
// rolled on it). Nothing is ranked from it: it only counts in "Calculate from what you have", with the stones in it.
export const WEAPON_CAT = "Weapons";
export const WEAPON_AVG = [-100, 500];   // the average damage % a weapon can be said to have (a sanity range)
// Whether class number cls may use the weapon: the item's own class list ("Warrior, Ninja, Sura"). No class chosen,
// or an item without a list, is allowed.
export function canWield(item, cls) {
  const list = item && typeof item.cls === "string" ? item.cls.split(",").map(x => x.trim()).filter(Boolean) : [];
  return !(cls >= 0) || !list.length || list.includes(CLASSES[cls]);
}
// How many of the slot's three squares a weapon takes, from the top: its picture is 32 pixels high per square
// (icons.cells: [column, row, height]), so daggers, bells and fans take 1, one-handed swords and bows 2 and
// two-handed weapons 3. A weapon without a picture takes all three.
export function weaponSquares(cell) {
  const h = Array.isArray(cell) ? +cell[2] : NaN;
  return h > 0 ? Math.max(1, Math.min(3, Math.round(h / 32))) : 3;
}
// The weapon the player has: { item (the site's item), lv, avg }, or null while none is chosen.
export function weaponOf(ext, byName) {
  const w = ext && ext.weapon, item = w && byName[w.item];
  if (!item || item.cat !== WEAPON_CAT) return null;
  const avg = typeof w.avg === "number" && w.avg >= WEAPON_AVG[0] && w.avg <= WEAPON_AVG[1] ? w.avg : 0;
  return { item, lv: Math.max(0, Math.min(w.lv | 0, item.mx)), avg };
}

// world: { byName, allm, pity } (the page's data). Each step costs the Calculator's average for its range, with the
// player's scroll picks, the shared guarantee numbers and any chance bonus; its gain is the change in the item's
// section bonus (damage.equipment, one map per level).
export function equipmentSteps(world, damage, settings) {
  const E = ext(settings), out = [], eq = damage.equipment || {}, level = E.level || 1;
  if (!world || !world.byName || !E.equip) return out;
  const cfg = { prices: settings.prices, gaya: settings.gaya, recipes: settings.recipes, rules: settings.rules, thr: settings.thr, own: settings.own, bonus: bonusOf(settings.boost) };
  const planFor = it => ({ picks: (settings.plans && settings.plans[it.n] && settings.plans[it.n].picks) || {}, pity: effectivePity(world.pity && world.pity[it.n], {}) });
  const bonusAt = (n, lv) => (eq[n] && eq[n][lv]) || {};
  const diff = (a, b) => {
    const g = {};
    for (const s of new Set(Object.keys(a).concat(Object.keys(b)))) { const d = (a[s] || 0) - (b[s] || 0); if (d) g[s] = d; }
    return g;
  };
  // the Calculator's average as a bill line: the materials (so a missing price shows) plus everything else in Yang
  const lineOf = r => ({
    yang: r.totals.avg.total - r.totals.avg.mat,
    items: Object.entries(r.need).filter(([, v]) => v.avg > 0).map(([k, v]) => [world.allm[k], v.avg]),
  });
  // the % bonuses only (stat points are not %, so they do not decide which chain or item is better)
  const total = o => Object.entries(o).reduce((t, [k, v]) => t + (STAT_POINTS.has(k) ? 0 : v), 0);
  const notPvp = it => !/\(PvP\)/.test(it.n);
  // The slot's damage chain for this class: the highest-level end item (no transmutation after it) that gives a
  // section bonus, walked back through the items that transmute into it, to the first one.
  const damageChain = cat => {
    const ok = it => it.cat === cat && notPvp(it) && canWear(damage, it.n, E.cls);
    const ends = Object.values(world.byName).filter(it => ok(it) && !it.evo && eq[it.n] && total(bonusAt(it.n, it.mx)) > 0).sort((x, y) => y.lv - x.lv);
    if (!ends.length) return null;
    const chain = [ends[0]];
    for (let p; (p = Object.values(world.byName).find(it => ok(it) && it.ev && it.evo === chain[0].n && !chain.includes(it))); ) chain.unshift(p);
    return chain;
  };

  // Steps along a chain from chain[0] at +start. baseline: what the player wears meanwhile (a switch keeps the old
  // item until the new one is better, so gain only counts from there); null on the player's own chain.
  const walk = (slot, chain, start, chainId, baseline, extra) => {
    let prev = null;
    const push = st => { out.push({ system: "equip", chain: chainId, requires: prev ? [prev] : [], gates: [], kind: "permanent", done: false, ...extra, ...st }); prev = st.id; };
    const worn = (n, lv) => {
      const b = bonusAt(n, lv);
      return baseline && !(eq[n] && total(b) >= total(baseline)) ? baseline : b;
    };
    chain.forEach((it, ci) => {
      let from = ci === 0 ? Math.max(0, Math.min(start | 0, it.mx)) : 0;
      // every level that raises a section bonus over the level before (levels that add nothing are passed through);
      // the top level too when a transmutation follows, since that needs the item at its top level
      const same = (x, y) => !Object.keys(diff(worn(it.n, x), worn(it.n, y))).length;
      const targets = [];
      for (let l = from + 1; l <= it.mx; l++) if (!same(l, l - 1)) targets.push(l);
      if (chain[ci + 1] && it.mx > from && !targets.includes(it.mx)) targets.push(it.mx);
      targets.forEach((to, ti) => {
        const r = computeChain([it], world.allm, cfg, { item: it.n, frm: from, to, evo: 0 }, planFor);
        // the first item of a switch has its own wear level too
        const gates = baseline && ci === 0 && ti === 0 && it.lv > level ? [levelGate(it.lv, level)] : [];
        push({ id: `${chainId}:${ci}:${to}`, label: "dmg.step.equip", labelArgs: { name: it.n, from, to, lv: ci * 100 + to }, gain: diff(worn(it.n, to), worn(it.n, from)), lines: [lineOf(r)], gates });
        from = to;
      });
      const next = chain[ci + 1];
      if (next) {
        const r = computeChain([it, next], world.allm, cfg, { item: it.n, frm: it.mx, to: 0, evo: 1 }, planFor);
        // the next item has its own wear level: below it the transmutation (and all after it) waits
        const gates = next.lv > level ? [levelGate(next.lv, level)] : [];
        push({ id: `${chainId}:${ci}:evo`, label: "dmg.step.transmute", labelArgs: { name: it.n, next: next.n, lv: ci * 100 + 99 }, gain: diff(worn(next.n, 0), worn(it.n, it.mx)), lines: [lineOf(r)], gates });
      }
    });
  };

  for (const { slot, cat } of EQUIP_SLOTS) {
    const cur = E.equip[slot], item = cur && world.byName[cur.item];
    if (!item) continue;
    const chain = evoChain(item, world.byName);
    if (chain.some(it => eq[it.n])) walk(slot, chain, cur.lv, `eq:${slot}`, null, {});
    // an item whose own chain never reaches the slot's damage chain: switch to that chain, from its first item at +0
    const best = damageChain(cat);
    if (best && !chain.includes(best[best.length - 1]))
      walk(slot, best, 0, `eqsw:${slot}`, bonusAt(item.n, Math.max(0, Math.min(cur.lv | 0, item.mx))), { replaces: item.n });
  }
  return out;
}

// ----- dragon stone alchemy: each stone counts at the top level of its class and clarity with all its bonuses (the
// wiki's tables). Grades: 0 none or below legendary (no bonus), 1 legendary matt, 2-6 mythic matt, clear, flawless,
// brilliant, excellent. A better stone is bought at its market price; with all six mythic, every bonus gains 20%,
// rounded down (the set bonus).
const GRADES = [null, ["Legendary", "matt"], ["Mythic", "matt"], ["Mythic", "clear"], ["Mythic", "flawless"], ["Mythic", "brilliant"], ["Mythic", "excellent"]];
export const STONES = [["diamond", 110000], ["ruby", 120000], ["jade", 130000], ["sapphire", 140000], ["garnet", 150000], ["onyx", 160000]]
  .map(([key, base]) => ({ key, base, vnum: g => base + (g === 1 ? 4000 : 5000 + (g - 2) * 100) }));
export const alchemyItem = (key, g) => `${GRADES[g][0]} dragon ${key} (${GRADES[g][1]})`;
// the highest level a stone of that grade reaches (wiki: +4 up to mythic flawless, +5 brilliant, +6 excellent)
export const stoneTopLevel = g => [0, 4, 4, 4, 4, 5, 6][g] || 0;
const SET_MYTHIC = 2;   // the set needs every stone mythic (any clarity)
export const BUY_FROM = 4;   // only mythic flawless, brilliant and excellent are priced and bought

// The stones a weapon's sockets take (damage.stones, the +4 ones: [{ name, vnum, gain }]), or none when the data has
// no usable list. The player ticks the ones in their weapon (ext.stones); they count while a weapon is chosen.
export const weaponStones = damage => (Array.isArray(damage.stones) ? damage.stones.filter(x => x && typeof x.name === "string" && x.gain && typeof x.gain === "object") : []);

// ----- talismans: six, one per element, each in its own slot of the talisman panel. The player says the level of
// each (ext.talismans: -1 for none). With all six worn the set counts at the lowest level, and every set level
// reached adds its bonus to the ones below (damage.talismans.sets, from the wiki).
export const TALISMANS = ["fire", "ice", "lightning", "wind", "dark", "earth"];
// What the data says about them, as far as it can be used: { items: { element: item name }, top: { element: its
// highest level }, sets: [{ level, gain }] from the lowest level up }, or null without all six items.
export function talismanData(damage, byName) {
  const t = damage && damage.talismans;
  if (!t || typeof t !== "object" || !t.items || typeof t.items !== "object") return null;
  const items = {}, top = {};
  for (const k of TALISMANS) {
    const it = typeof t.items[k] === "string" ? byName[t.items[k]] : null;
    if (!it) return null;
    items[k] = it.n; top[k] = it.mx;
  }
  const sets = (Array.isArray(t.sets) ? t.sets : []).filter(s => s && Number.isInteger(s.level) && s.level >= 0 && s.gain && typeof s.gain === "object").sort((a, b) => a.level - b.level);
  return { items, top, sets };
}
// The set the player has: { level: the lowest of the six (-1 while one is missing), gain: { section: % } }.
export function talismanSet(talismans, levels) {
  const have = TALISMANS.map(k => { const v = (levels || {})[k]; return Number.isInteger(v) ? v : -1; });
  const level = Math.min(...have), gain = {};
  if (talismans && level >= 0) for (const s of talismans.sets) if (s.level <= level) for (const k in s.gain) gain[k] = (gain[k] || 0) + s.gain[k];
  return { level, gain };
}

const setExtra = v => Math.floor(v * 0.2);
// Whether the stones the player has (ext.alchemy) make the set, and what one stone of grade g gives: { section: % }.
export const alchemySetOn = alchemy => STONES.every(st => ((alchemy || {})[st.key] || 0) >= SET_MYTHIC);
export function stoneBonus(damage, key, g, set) {
  const table = (damage.alchemy || {})[key] || {}, o = {};
  for (const sec in table) { const v = g >= 1 ? table[sec][g - 1] : 0; if (v) o[sec] = v + (set ? setExtra(v) : 0); }
  return o;
}

export function alchemySteps(damage, settings) {
  const A = ext(settings).alchemy || {}, out = [];
  const grade = key => A[key] || 0;
  const setOn = alchemySetOn(A);
  const extra = setExtra;
  const bonus = (key, g, set) => stoneBonus(damage, key, g, set);
  const diff = (a, b) => { const g = {}; for (const s of new Set(Object.keys(a).concat(Object.keys(b)))) { const d = (a[s] || 0) - (b[s] || 0); if (d) g[s] = d; } return g; };
  for (const st of STONES) {
    for (let g = Math.max(grade(st.key) + 1, BUY_FROM); g <= 6; g++) {
      out.push({
        id: `alch:${st.key}:${g}`, system: "alch", chain: `alch:${st.key}`, label: "dmg.step.alch", labelArgs: { name: alchemyItem(st.key, g) },
        gain: diff(bonus(st.key, g, setOn), bonus(st.key, grade(st.key), setOn)), lines: [{ yang: 0, items: [[alchemyItem(st.key, g), 1]] }],
        requires: [], gates: [], kind: "permanent", done: false,
      });
    }
  }
  if (!setOn) {
    // the set: 20% on each stone's bonus once every stone is mythic (a mythic flawless bought for those below)
    const gain = {};
    for (const st of STONES) for (const [sec, v] of Object.entries(bonus(st.key, grade(st.key) >= SET_MYTHIC ? grade(st.key) : BUY_FROM, false))) if (extra(v)) gain[sec] = (gain[sec] || 0) + extra(v);
    out.push({
      id: "alch:set", system: "alch", chain: "alch:set", label: "dmg.step.alchSet", labelArgs: {},
      gain, lines: [], requires: STONES.filter(st => grade(st.key) < SET_MYTHIC).map(st => `alch:${st.key}:${BUY_FROM}`),
      gates: [], kind: "permanent", done: false,
    });
  }
  return out;
}

// Every step, in a fixed order (the ranking keeps this order between equal steps). world (the page's data) is needed
// for the equipment steps; without it they are left out.
export const allSteps = (extra, damage, settings, world) =>
  existingSteps(extra, damage, settings).concat(newSteps(damage, settings), alchemySteps(damage, settings), equipmentSteps(world, damage, settings));
