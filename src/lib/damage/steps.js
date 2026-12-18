// The Damage tab's steps: every single thing a player can do next for more damage against monsters, Metin stones,
// bosses or in dungeons, built from the site's own data (`extra` in data/defaults.js), the wiki-only numbers
// (data/damage.js) and what the player says they have (settings.ext). Pure functions, no React and no DOM.
//
// A step: { id, system, chain, label, labelArgs, gain: { section: % }, lines: [bill lines], requires: [step ids],
//   gates: [{ kind, need, have }], note?, kind: "permanent" | "nonYang" | "temporary", hours?, done }.
// chain groups the levels of one thing (a skill, the biologist, a rank…); gain is what the step adds on top of the previous one. lines are priced with priceOf (lib/bills.js).
// requires are other steps (paid in Yang, ranked as a bundle); gates are not Yang (level, pet level, guild…).

import { bookPassiveLines, priceOf } from "../bills.js";
import { missionPlan } from "../biology.js";
import { recipes } from "../../data/damageRecipes.js";

// What one of an item costs: its crafting recipe when there is one (data/damageRecipes.js), else the item itself.
const itemLine = name => (recipes[name] ? { ...recipes[name] } : { yang: 0, items: [[name, 1]] });

export const SECTIONS = ["monsters", "metins", "bosses", "dungeons"];

// Which of the four sections a bonus text is about, or null. All races (PvP), magic/melee attack, half-humans,
// elements, Razador/Nemere and defence never count.
export function sectionOf(text) {
  const s = String(text || "");
  if (/all races|magic\/melee|half|element|razador|nemere|defen/i.test(s)) return null;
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

const gainOf = texts => {
  const g = {};
  for (const t of texts) { const s = sectionOf(t); if (s) g[s] = (g[s] || 0) + pctOf(t); }
  return g;
};
const ext = settings => settings.ext || {};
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

  // book passives: every level index 1..40 is a step; only Brave warrior and Champion of the dungeons give
  // section bonuses, but every passive's levels are steps because the Passive Master set needs them at P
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

  // passive sets: Passive Master follows the passive levels; the others are ticked by the player (ext.sets)
  damage.sets.forEach((s, i) => {
    const needs = s.needs || {};
    const byLevels = Object.keys(needs).length > 0;
    out.push({
      id: `set:${i}`, system: "set", chain: `set:${i}`, label: "dmg.step.set", labelArgs: { name: s.name },
      gain: { ...s.gain }, lines: (s.items || []).map(itemLine),
      requires: Object.entries(needs).map(([k, L]) => `passive:${k}:${L}`),
      gates: s.needsText ? [{ kind: "text", need: s.needsText, have: false }] : [],
      kind: "permanent",
      done: byLevels ? Object.entries(needs).every(([k, L]) => ((E[k] && E[k][0]) || 0) >= L) : !!(E.sets && E.sets[s.name]),
    });
  });
  return out;
}

// Steps for the systems only the wiki has: rank, the Buffi love items, guild skills and temporary buffs.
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

  // Buffi love items: the Gaya versions only (no marriage needed). ext.buffi[section]: 1 when the player has it.
  const buffi = E.buffi || {};
  for (const b of damage.buffi) {
    out.push({
      id: `buffi:${b.section}:gaya`, system: "buffi", chain: `buffi:${b.section}`, label: "dmg.step.item", labelArgs: { name: b.name },
      gain: { [b.section]: b.pct }, lines: [{ yang: 0, items: b.gayaCost ? [["Gaya", b.gayaCost]] : [[b.name, 1]] }], requires: [], gates: [],
      kind: "permanent", done: (buffi[b.section] || 0) >= 1,
    });
  }

  // guild skills: paid in guild gold, so never ranked by Yang; Metin, boss and dungeon damage open at monster damage 5/5
  const guild = E.guild || {};
  for (const sec of SECTIONS) {
    const t = damage.guild[sec];
    if (!t) continue;
    t.forEach((v, k) => {
      const L = k + 1;
      out.push({
        id: `guild:${sec}:${L}`, system: "guild", chain: `guild:${sec}`, label: "dmg.step.guild", labelArgs: { sec, lv: L },
        gain: { [sec]: v - (k ? t[k - 1] : 0) }, lines: [], requires: L > 1 ? [`guild:${sec}:${L - 1}`] : [],
        gates: sec !== "monsters" && L === 1 ? [{ kind: "guild", need: 5, have: guild.monsters || 0 }] : [],
        kind: "nonYang", done: (guild[sec] || 0) >= L,
      });
    });
  }

  // permanent boost items, bought once: gain is what each adds over its free Bronze version (see fetch-damage.ps1)
  const perms = E.perms || {};
  for (const x of damage.permanent || []) {
    out.push({
      id: `perm:${x.name}`, system: "perm", chain: `perm:${x.name}`, label: "dmg.step.item", labelArgs: { name: x.name },
      gain: { ...x.gain }, lines: [itemLine(x.name)], requires: [], gates: [],
      kind: "permanent", done: !!perms[x.name],
    });
  }

  // temporary buffs: never in the permanent ranking
  damage.temporary.forEach((b, i) => {
    out.push({
      id: `temp:${i}`, system: "temp", chain: `temp:${i}`, label: "dmg.step.item", labelArgs: { name: b.name },
      gain: { [b.section]: b.pct }, lines: [{ yang: 0, items: [[b.name, 1]] }], requires: [], gates: [],
      kind: "temporary", hours: b.hours, done: false,
    });
  });
  return out;
}

// The permanent items in a sensible order for the page: those that help everywhere first, then by section
// (monsters, Metin stones, bosses, dungeons), and within a section dragon god items, then dews, then fish.
export function sortPermanent(list) {
  const secRank = x => { const k = Object.keys(x.gain); return k.length === SECTIONS.length ? -1 : Math.min(...k.map(s => SECTIONS.indexOf(s))); };
  const kindRank = x => (/dragon god/i.test(x.name) ? 0 : /dew/i.test(x.name) ? 1 : /fish/i.test(x.name) ? 2 : 3);
  return list.slice().sort((a, b) => secRank(a) - secRank(b) || kindRank(a) - kindRank(b) || a.name.localeCompare(b.name));
}

// Every step, in a fixed order (the ranking keeps this order between equal steps).
export const allSteps = (extra, damage, settings) => existingSteps(extra, damage, settings).concat(newSteps(damage, settings));
