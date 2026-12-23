// A try at working out the player's bonuses ("Your bonuses now") instead of asking for them: everything the Damage
// tab knows the player has, added up per bonus. Pure functions, no React and no DOM.
//
// It can only be a floor. The page does not know the random bonuses rolled on items (but for the weapon's average
// damage, which the player types), costumes, the pouch, ring, gloves and emblem, temporary items (the free Bronze ones included), guild skills or
// anything else the character window adds; so the window should show at least this much, never less.
import { existingSteps, newSteps, stoneBonus, alchemySetOn, weaponStones, weaponOf, talismanData, talismanSet, EQUIP_SLOTS, STONES } from "./steps.js";
import { statEffects } from "./rank.js";

// The bonuses added up, in the order they are shown: the six percentages of "Your bonuses now".
export const NOW_KEYS = ["monsters", "metins", "bosses", "dungeons", "avg", "mm"];
// Where a bonus comes from, in the order of the "What you have" card.
export const NOW_SOURCES = ["rank", "equip", "weapon", "stone", "talisman", "alch", "skill", "pet", "skin", "mount", "bio", "passive", "set", "perm"];

// A source may also give what only the damage view counts: a plain attack value (Leadership's "Attack value (PvM)",
// the biologist's "Attack Value +50"), a percentage of it, attack speed, the chance of a critical hit and the
// critical attack bonus. The page cannot add those up to what the character window shows (most of the attack comes
// from the weapon and the stats), so they are listed with their source and have no total to compare.
export const NOW_EXTRA = ["attack", "atkPct", "speed", "crit", "critDmg"];

const add = (into, gain, keys = [...NOW_KEYS, ...NOW_EXTRA]) => { for (const k in gain) if (keys.includes(k) && gain[k]) into[k] = (into[k] || 0) + gain[k]; };
const tidy = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v * 100) / 100]));

// { total: { key: % }, parts: [{ source, gain: { key: %, and any of NOW_EXTRA } }] }: every source that gives
// something, and the sum of the six percentages.
// world: { byName } (the page's data), for the equipment.
export function bonusesNow(extra, damage, settings, world) {
  const E = settings.ext || {}, by = Object.fromEntries(NOW_SOURCES.map(s => [s, {}]));
  // what the player has done already of the page's own steps: pet and mount skills, skins, biologist missions, sets,
  // rank and permanent items. Passives are counted below, since their first level gives something too.
  for (const st of existingSteps(extra, damage, settings).concat(newSteps(damage, settings)))
    if (st.done && st.kind === "permanent" && by[st.system] && st.system !== "passive") add(by[st.system], st.gain);
  for (const p of extra.passives4) {
    const table = damage.passives[p.key] || {}, have = Math.min((E[p.key] && E[p.key][0]) || 0, 40);
    add(by.passive, Object.fromEntries(Object.keys(table).map(sec => [sec, table[sec][have] || 0])));
  }
  // equipment: what the item in each slot gives at its level (damage.equipment, one map per level)
  for (const { slot } of EQUIP_SLOTS) {
    const cur = (E.equip || {})[slot], item = cur && world.byName[cur.item], levels = item && (damage.equipment || {})[item.n];
    if (levels) add(by.equip, levels[Math.max(0, Math.min(cur.lv | 0, item.mx))] || {});
  }
  // the weapon: the average damage rolled on it, and the stones in its sockets the player ticked (damage.stones:
  // the +4 ones, from the wiki's tooltips). Neither counts while no weapon is chosen.
  const weapon = weaponOf(E, world.byName);
  if (weapon) {
    add(by.weapon, { avg: weapon.avg });
    for (const x of weaponStones(damage)) if (E.stones && E.stones[x.name] === true) add(by.stone, x.gain);
  }
  // the talisman set, at the lowest level of the six
  add(by.talisman, talismanSet(talismanData(damage, world.byName), E.talismans).gain);
  // the class's skill group: its buffs at P turn the stat points typed into monster strength and magic/melee
  // (GROUP_BUFFS in rank.js); nothing while no class is chosen
  if (E.cls >= 0) { const fx = statEffects(E.stats || {}, { cls: E.cls, group: E.group }); add(by.skill, { monsters: fx.monsters, mm: fx.mm }); }
  // dragon stones, with the set bonus when all six are mythic
  const set = alchemySetOn(E.alchemy);
  for (const { key } of STONES) add(by.alch, stoneBonus(damage, key, (E.alchemy || {})[key] || 0, set));

  const total = Object.fromEntries(NOW_KEYS.map(k => [k, 0])), parts = [];
  for (const source of NOW_SOURCES) {
    if (!Object.keys(by[source]).length) continue;
    add(total, by[source], NOW_KEYS);
    parts.push({ source, gain: tidy(by[source]) });
  }
  return { total: tidy(total), parts };
}
