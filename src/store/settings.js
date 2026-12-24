// The user's settings: starting values, and reading saved settings back in safely.
import { HIT_DEFAULTS, WEAPONS } from "../lib/hit.js";
import { STONES, TALISMANS, talismanData, WEAPON_CAT, WEAPON_AVG, attackMiddle } from "../lib/damage/steps.js";
import { cleanOthers } from "../lib/compare.js";

export const clone = o => JSON.parse(JSON.stringify(o));

// Looks items up by name and works out, for every evolved item, which item it evolves from.
export function indexItems(list) {
  const items = list.map(i => ({ ...i, prev: undefined }));
  const byName = Object.fromEntries(items.map(i => [i.n, i]));
  const pred = {};
  for (const i of items) if (i.ev && i.evo) (pred[i.evo] = pred[i.evo] || []).push(i);
  for (const t in pred) if (byName[t]) byName[t].prev = { n: pred[t].map(i => i.n).join(" / "), ev: pred[t][0].ev };
  return { items, byName, cats: [...new Set(items.map(i => i.cat))] };
}

// Items only the Damage tab prices (rank tokens, elixirs, permanent items): they get a row on
// the Prices tab like the other extra items. Gaya-priced ones are paid in Gaya and need no row; crafted ones
// (damage.recipes) give rows to what they are made of. Throws when the data is broken inside: baseData catches it.
const ALCHEMY_GRADES = [["Mythic", "flawless"], ["Mythic", "brilliant"], ["Mythic", "excellent"]];   // the ones bought (lib/damage/steps.js BUY_FROM)
export function damageItemNames(damage) {
  if (!damage) return [];
  const names = [], recipes = damage.recipes, open = new Set();   // open: the recipes being followed right now
  // a crafted item needs a row for what its recipe uses, not for itself
  const add = n => {
    if (recipes[n]) {
      if (open.has(n)) throw new Error("the recipe of " + n + " leads back to itself");
      open.add(n);
      recipes[n].items.forEach(([m]) => add(m));
      open.delete(n);
      return;
    }
    if (n !== "Yang" && n !== "Gaya" && !names.includes(n)) names.push(n);
  };
  damage.rank.forEach(r => r.fruit.items.forEach(([n]) => add(n)));
  damage.temporary.forEach(b => add(b.name));
  damage.sets.forEach(s => (s.items || []).forEach(add));
  (damage.permanent || []).forEach(x => add(x.name));
  // perfect dragon stones, bought on the market (their own section on the Prices tab), in the game's
  // order: the database does not keep the order of an object's keys
  for (const { key } of STONES) if (damage.alchemy && damage.alchemy[key]) for (const [cls, clarity] of ALCHEMY_GRADES) add(`${cls} dragon ${key} (${clarity})`);
  return names;
}

export function defaultSettings(data) {
  const d = clone(data.defaults);
  for (const m of data.xmats) if (!(m in d.prices)) d.prices[m] = 0;
  const skills = {}, skins = {};
  data.extra.skills.forEach((_, i) => (skills[i] = [0, 0]));
  data.extra.skins.forEach((_, i) => (skins[i] = [false, false]));
  const M = data.extra.mount, mount = { lv: [1, 1], skills: {} };   // evolutions follow from the levels, so they are not stored
  M.skills.forEach((_, i) => (mount.skills[i] = [0, 0]));
  // Biologist: missions from..to (positions in extra.biology, both included), items already handed in for the first,
  // and whether time removers are used and the biologist event is on. Elixirs are always used: with one a hand-in never fails.
  const bio = { from: 0, to: data.extra.biology.length - 1, done: 0, timer: true, event: false };
  // Crafting: the materials one try takes ([name, quantity]), the Yang fee per try, the success chance and how many to make.
  // item: the id of the crafting item picked from the admins' list, or "" for a recipe of the user's own
  const craft = { rows: [], yang: 0, chance: 1, count: 1, item: "" };
  return {
    v: 1,
    over: {},          // prices changed in this browser only, on top of the shared ones
    localCfg: false,   // true when rules were changed in this browser only
    ext: { rod: [0, 9], pick: [0, 9], fish: [0, 0], mine: [0, 0], lead: [0, 0], brave: [0, 0], dragon: [0, 0], champ: [0, 0], pchance: [0.5, 0.5], chance: 0.5, evo: [false, false, false], skills, skins, mount, bio, craft,
      // Damage tab: what the player has that no other tab asks for. rank: 0 none, 1 Heroic, 2 Divine;
      // sets and perms: { name: true } for the sets and permanent items the player has
      level: 1, petLevel: 1, rank: 0, cls: -1, ownSkins: data.extra.skins.map(() => false),
      sets: {}, perms: {},
      weapon: { item: "", lv: 0, avg: 0 },   // the weapon: item name ("" for none), level, and the average damage % rolled on it
      stones: {},   // { name: true } for the stones in the weapon (damage.stones)
      talismans: Object.fromEntries(TALISMANS.map(k => [k, -1])),   // each talisman's level, -1 for none (lib/damage/steps.js)
      // the player's current bonuses in % (for the damage gain), and how the sections sort: "bonus" or "damage"
      // attack: the character window's (average); str/int/dex/vit: stat points; group: the skill group (0 or 1), whose
      // buffs count at P (see GROUP_BUFFS in lib/damage/rank.js)
      stats: { monsters: 0, metins: 0, bosses: 0, dungeons: 0, avg: 0, mm: 0, crit: 0, critDmg: 0, atkMin: 0, atkMax: 0, attack: 0, str: 0, int: 0, dex: 0, vit: 0 }, sortBy: "bonus", group: 0,
      hit: { ...HIT_DEFAULTS, rates: {} },   // the Hit damage page's values (lib/hit.js); its own rates object
      // equipment the player has, per slot (see EQUIP_SLOTS in lib/damage/steps.js): item name ("" for none) and level
      alchemy: { diamond: 0, ruby: 0, jade: 0, sapphire: 0, garnet: 0, onyx: 0 },   // dragon stone grade 0-6 (see lib/damage/steps.js)
      equip: Object.fromEntries(["helmet", "armour", "shield", "earrings", "bracelet", "necklace", "belt", "shoes"].map(k => [k, { item: "", lv: 0 }])) },
    prices: d.prices,
    gaya: d.gaya,
    rules: d.rules,
    recipes: d.recipes,
    own: {},           // the user's own price for a scroll, by scroll number
    have: {},          // how many of each item the user already has, by name (the totals panel subtracts them)
    boost: { event: [false, 0], guild: [false, 0] },
    budget: 0,         // the Yang the user has, for "What can my budget reach?" (0 = not typed)   // extra upgrade chance: [switched on, percent] (see bonusOf in lib/logic.js)
    thr: d.thr,
    sel: d.sel,        // { item, frm, to, evo }
    plans: d.plans,    // per item: { picks: { level: scroll } }
    filt: { cat: "", cls: "", q: "" },
    others: [],        // the Compare tab's other players: [{ name, code }] (lib/compare.js)
    // the user's characters, and which one is in use: see "characters" at the end of this file
    chars: [{ name: "" }],
    cur: 0,
  };
}

// Returns `current` with everything valid from `saved` laid over it. Unknown or broken parts are ignored.
export function mergeSettings(current, saved, data) {
  if (!saved || typeof saved !== "object") return current;
  const state = clone(current), d = defaultSettings(data);
  for (const k of ["gaya", "thr"]) if (isFinite(+saved[k])) state[k] = +saved[k];
  for (const k of ["rules", "own", "sel", "plans", "filt"]) if (saved[k] && typeof saved[k] === "object") state[k] = Object.assign({}, d[k], saved[k]);
  // sel.evo used to be a checkbox (evolve once, ending at +0 of the evolved item); it is now the number of evolutions.
  if (typeof state.sel.evo === "boolean") { if (state.sel.evo) state.sel.to = 0; state.sel.evo = state.sel.evo ? 1 : 0; }
  // Only the scroll picks are kept per item. The "fails until guaranteed" numbers used to be stored here as well;
  // they now come from the shared database, so any found in old saved settings are dropped.
  state.plans = Object.fromEntries(Object.entries(state.plans).map(([name, plan]) => [name, { picks: (plan && typeof plan.picks === "object" && plan.picks) || {} }]));
  if (saved.ext && typeof saved.ext === "object") {
    for (const k of ["rod", "pick", "fish", "mine", "lead", "brave", "dragon", "champ", "evo"]) if (Array.isArray(saved.ext[k])) state.ext[k] = saved.ext[k].slice(0, d.ext[k].length);
    if (Array.isArray(saved.ext.pchance)) state.ext.pchance = [0, 1].map(i => (+saved.ext.pchance[i] > 0 && +saved.ext.pchance[i] <= 1 ? +saved.ext.pchance[i] : 0.5));
    if (isFinite(+saved.ext.chance) && +saved.ext.chance > 0) state.ext.chance = +saved.ext.chance;
    for (const k of ["skills", "skins"]) if (saved.ext[k]) for (const i in d.ext[k]) if (Array.isArray(saved.ext[k][i])) state.ext[k][i] = saved.ext[k][i].slice(0, 2);
    const sm = saved.ext.mount, dm = d.ext.mount;
    state.ext.mount = dm;
    if (sm && typeof sm === "object") {
      if (Array.isArray(sm.lv)) dm.lv = [0, 1].map(i => (+sm.lv[i] >= 1 && +sm.lv[i] <= 30 ? Math.floor(+sm.lv[i]) : 1));
      if (sm.skills) for (const i in dm.skills) if (Array.isArray(sm.skills[i])) dm.skills[i] = sm.skills[i].slice(0, 2);
    }
    const sb = saved.ext.bio, db = d.ext.bio, last = db.to;
    state.ext.bio = db;
    if (sb && typeof sb === "object") {
      const pos = v => Math.min(Math.max(Math.floor(+v) || 0, 0), last);
      db.from = Math.min(Math.max(Math.floor(+sb.from) || 0, 0), last + 1);   // last + 1: every mission done (Damage tab)
      db.to = isFinite(+sb.to) ? pos(sb.to) : last;
      db.done = Math.max(Math.floor(+sb.done) || 0, 0);
      for (const k of ["timer", "event"]) if (typeof sb[k] === "boolean") db[k] = sb[k];
    }
    // Damage tab: whole numbers in range and true/false only; anything else keeps the default
    const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    const se = saved.ext;
    if (whole(se.level, 1, 120)) state.ext.level = se.level;
    if (whole(se.petLevel, 1, 120)) state.ext.petLevel = se.petLevel;
    if (whole(se.rank, 0, 2)) state.ext.rank = se.rank;
    if (whole(se.cls, 0, 3)) state.ext.cls = se.cls;   // the class: 0 Warrior, 1 Ninja, 2 Sura, 3 Shaman (-1 none)
    state.ext.stats = { ...d.ext.stats };
    if (se.stats && typeof se.stats === "object") for (const k in state.ext.stats) if (typeof se.stats[k] === "number" && isFinite(se.stats[k])) state.ext.stats[k] = se.stats[k];
    // the attack is typed as its range (atkMin, atkMax) and counted at the middle (attack). Settings saved before the
    // range have the middle only: it then stands for both ends
    const st = state.ext.stats;
    for (const k of ["atkMin", "atkMax"]) if (!(st[k] >= 0)) st[k] = 0;
    if (st.atkMin > 0 || st.atkMax > 0) st.attack = attackMiddle(st.atkMin, st.atkMax);
    else if (st.attack > 0) st.atkMin = st.atkMax = st.attack;
    if (se.sortBy === "damage" || se.sortBy === "bonus") state.ext.sortBy = se.sortBy;
    if (se.group === 0 || se.group === 1) state.ext.group = se.group;
    state.ext.ownSkins = d.ext.ownSkins.map((v, i) => (Array.isArray(se.ownSkins) && se.ownSkins[i] === true) || v);
    for (const k of ["sets", "perms", "stones"]) {   // { name: true } for what the player has
      state.ext[k] = {};
      if (se[k] && typeof se[k] === "object") for (const name in se[k]) if (se[k][name] === true) state.ext[k][name] = true;
    }
    // Hit damage page: numbers (not below 0 except resistances, which can be negative), switches, and the choices
    state.ext.hit = { ...HIT_DEFAULTS };
    if (se.hit && typeof se.hit === "object") {
      const choices = { mode: ["normal", "skill"], target: ["monster", "boss", "metin"], cls: Object.keys(WEAPONS) };
      for (const k in HIT_DEFAULTS) {
        const v = se.hit[k], def = HIT_DEFAULTS[k];
        if (typeof def === "number" && typeof v === "number" && isFinite(v) && (v >= 0 || /Res$/.test(k))) state.ext.hit[k] = v;
        else if (typeof def === "boolean" && typeof v === "boolean") state.ext.hit[k] = v;
        else if (choices[k] && choices[k].includes(v)) state.ext.hit[k] = v;
      }
      // the weapon must be one the class uses; measurements only for real class:weapon pairs with positive numbers
      const H = state.ext.hit;
      H.weapon = WEAPONS[H.cls].includes(se.hit.weapon) ? se.hit.weapon : WEAPONS[H.cls][0];
      H.rates = {};
      if (se.hit.rates && typeof se.hit.rates === "object") for (const key in se.hit.rates) {
        const [c, w] = key.split(":"), m = se.hit.rates[key];
        if (WEAPONS[c] && WEAPONS[c].includes(w) && m && [m.hits, m.seconds, m.atkSpeed].every(x => typeof x === "number" && x > 0)) H.rates[key] = { hits: m.hits, seconds: m.seconds, atkSpeed: m.atkSpeed };
      }
    }
    // talismans: a level the item has, or none
    const tal = data.damage ? talismanData(data.damage, data.byName) : null;
    state.ext.talismans = { ...d.ext.talismans };
    if (se.talismans && typeof se.talismans === "object") for (const k of TALISMANS) if (whole(se.talismans[k], 0, tal ? tal.top[k] : 25)) state.ext.talismans[k] = se.talismans[k];
    state.ext.alchemy = { ...d.ext.alchemy };
    if (se.alchemy && typeof se.alchemy === "object") for (const k in d.ext.alchemy) if (whole(se.alchemy[k], 0, 6)) state.ext.alchemy[k] = se.alchemy[k];
    // equipment: an item of the slot's kind and a level it has; anything else empties the slot
    const slotCat = { helmet: "Helmet", armour: "Armour", shield: "Shield", earrings: "Earrings", bracelet: "Bracelet", necklace: "Necklace", belt: "Belts", shoes: "Shoes" };
    state.ext.equip = clone(d.ext.equip);
    if (se.equip && typeof se.equip === "object") for (const k in slotCat) {
      const v = se.equip[k], it = v && data.byName[v.item];
      if (it && it.cat === slotCat[k]) state.ext.equip[k] = { item: it.n, lv: whole(v.lv, 0, it.mx) ? v.lv : 0 };
    }
    // the weapon: a weapon of this site, a level it has and an average damage in range; anything else leaves none
    state.ext.weapon = { ...d.ext.weapon };
    const sw = se.weapon, wit = sw && typeof sw === "object" && data.byName[sw.item];
    if (wit && wit.cat === WEAPON_CAT) state.ext.weapon = { item: wit.n, lv: whole(sw.lv, 0, wit.mx) ? sw.lv : 0,
      avg: typeof sw.avg === "number" && sw.avg >= WEAPON_AVG[0] && sw.avg <= WEAPON_AVG[1] ? sw.avg : 0 };
    // Herbalist and Blessing of the Sea used to be ticks of their own; they are now made of their items
    if (data.damage) for (const set of data.damage.sets) if (set.items && state.ext.sets[set.name]) {
      set.items.forEach(n => { state.ext.perms[n] = true; });
      delete state.ext.sets[set.name];
    }
    const sc = saved.ext.craft, dc = d.ext.craft;
    state.ext.craft = dc;
    if (sc && typeof sc === "object") {
      if (Array.isArray(sc.rows)) dc.rows = sc.rows.filter(r => Array.isArray(r) && typeof r[0] === "string" && isFinite(+r[1]) && +r[1] >= 0).map(r => [r[0], +r[1]]);
      if (isFinite(+sc.yang) && +sc.yang >= 0) dc.yang = +sc.yang;
      if (+sc.chance > 0 && +sc.chance <= 1) dc.chance = +sc.chance;
      if (isFinite(+sc.count) && +sc.count >= 0) dc.count = Math.floor(+sc.count);
      if (typeof sc.item === "string") dc.item = sc.item;
    }
  }
  if (saved.boost && typeof saved.boost === "object") {
    for (const k of ["event", "guild"]) {
      const b = saved.boost[k];
      if (Array.isArray(b)) state.boost[k] = [!!b[0], Math.min(Math.max(+b[1] || 0, 0), 100)];
    }
  }
  if (isFinite(+saved.budget) && +saved.budget >= 0) state.budget = +saved.budget;
  if (saved.have && typeof saved.have === "object") for (const k in saved.have) if (+saved.have[k] > 0) state.have[k] = Math.floor(+saved.have[k]);
  if (saved.prices) for (const m of data.allm) if (isFinite(+saved.prices[m])) state.prices[m] = +saved.prices[m];
  // recipes are fixed, so any found in old saved settings are ignored
  if (saved.over && typeof saved.over === "object") {
    state.over = {};
    for (const k in saved.over) if (isFinite(+saved.over[k])) state.over[k] = +saved.over[k];
  }
  state.others = cleanOthers(saved.others);
  state.localCfg = !!saved.localCfg;
  if (!data.byName[state.sel.item]) state.sel = d.sel;
  // characters: the one in use is the settings themselves (read above); the others are checked the same way
  const chars = Array.isArray(saved.chars) ? saved.chars.filter(c => c && typeof c === "object").slice(0, MAX_CHARS) : [];
  state.cur = Number.isInteger(saved.cur) && saved.cur >= 0 && saved.cur < chars.length ? saved.cur : 0;
  state.chars = chars.length ? chars.map((c, i) => ({ name: charName(c.name), ...(i === state.cur ? {} : cleanChar(c, data)) })) : [{ name: "" }];
  return state;
}

// ----- characters
// The settings hold one character at a time: ext, have and budget are those of the character in use. The others wait
// in settings.chars, which lists every character in order: { name } for the one in use (settings.cur is its position)
// and { name, ext, have, budget } for the rest. Prices, rules and everything else are the same for all of them.
// A name may be empty: the page then shows "Character 2" in its language.
export const MAX_CHARS = 20, CHAR_NAME = 30;
const OWN = ["ext", "have", "budget"];   // what each character keeps for itself
const KEPT = ["craft", "sortBy"];        // the parts of ext that are not about a character: they stay when switching

const charName = name => (typeof name === "string" ? name.trim().slice(0, CHAR_NAME) : "");
// A waiting character's values, checked like saved settings are.
function cleanChar(c, data) {
  const m = mergeSettings(defaultSettings(data), { ext: c.ext, have: c.have, budget: c.budget }, data);
  return { ext: m.ext, have: m.have, budget: m.budget };
}
// These change the settings they are given, as the store's update does.
// Puts the character in use back in the list, with its values.
function park(s) {
  for (const k of OWN) s.chars[s.cur][k] = s[k];
}
// Makes the character at position i the one in use.
function wake(s, i) {
  const c = s.chars[i], kept = KEPT.map(k => s.ext[k]);
  for (const k of OWN) { s[k] = c[k]; delete c[k]; }
  KEPT.forEach((k, n) => { s.ext[k] = kept[n]; });
  s.cur = i;
}
export function switchChar(s, i) {
  if (i === s.cur || !s.chars[i]) return;
  park(s);
  wake(s, i);
}
// Adds a character and makes it the one in use: empty, or with copy a copy of the one in use. False when the list is full.
export function addChar(s, data, { name = "", copy = false } = {}) {
  if (s.chars.length >= MAX_CHARS) return false;
  const d = copy ? s : defaultSettings(data);
  const values = clone({ ext: d.ext, have: d.have, budget: d.budget });
  park(s);
  s.chars.push({ name: charName(name), ...values });
  wake(s, s.chars.length - 1);
  return true;
}
export function renameChar(s, i, name) {
  if (s.chars[i]) s.chars[i].name = charName(name);
}
// Deletes a character with everything filled in for it. Deleting the one in use puts the one before it in use
// (the next one for the first). False for the last character, which stays.
export function removeChar(s, i) {
  if (s.chars.length < 2 || !s.chars[i]) return false;
  if (i === s.cur) wake(s, i ? i - 1 : 1);
  s.chars.splice(i, 1);
  if (s.cur > i) s.cur--;
  return true;
}
// The characters not in use, for the Compare tab: [{ index, name, ext }].
export const otherChars = s => s.chars.map((c, index) => ({ index, name: c.name, ext: c.ext })).filter(c => c.index !== s.cur);
