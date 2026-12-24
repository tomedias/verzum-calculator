// Comparing what two players have. A profile is what the Damage tab's "What you have" card holds (never Yang, prices
// or anything about a sign-in); a code is a profile as one line of text, made on one player's page and pasted on
// another's. Pure functions, no React and no DOM.
//
// A profile: { cls, group, level, petLevel, rank, stats: { key: number }, equip: { slot: { item, lv } },
//   alchemy: { stone: 0-6 }, skills: [0-10], skins: [true/false], mountLv, mountSkills: [0-10], bio, passives:
//   { key: level index }, perms: { name: true }, sets: { name: true }, weapon: { item, lv, avg }, stones:
//   { name: true } (the ones in the weapon), talismans: { element: level, -1 for none } }. skills, skins and
//   mountSkills go by position in the site's lists, as the saved settings do.
import { EQUIP_SLOTS, STONES, TALISMANS, WEAPON_CAT, WEAPON_AVG, permanentItems, sectionOf, weaponStones, talismanData, talismanSet } from "./damage/steps.js";

// The code's version, and how many entries the list of each version has. Version 1 had no weapon, stones or
// talismans: its codes still read (a saved player keeps theirs), as a player whose code does not say.
const VERSION = 2;
const ENTRIES = { 1: 16, 2: 19 };
const PREFIX = "CMP";
const STATS = ["monsters", "metins", "bosses", "dungeons", "avg", "mm", "attack", "str", "int", "dex", "vit"];
export const PCT_STATS = STATS.slice(0, 6), POINT_STATS = STATS.slice(6);
export const MAX_OTHERS = 30, NAME_LENGTH = 30;
const CODE_SHAPE = /^CMP\d+\.[A-Za-z0-9_-]+$/;
const TOP_PASSIVE = 40;   // P, the last of PASSIVE_LEVELS (lib/bills.js)

const whole = (v, lo, hi, def) => (Number.isInteger(v) && v >= lo && v <= hi ? v : def);
const number = v => (typeof v === "number" && isFinite(v) && Math.abs(v) <= 1e7 ? Math.round(v * 100) / 100 : 0);
const obj = v => (v && typeof v === "object" ? v : {});
const list = v => (Array.isArray(v) ? v : []);
// the sets ticked by hand (Skill Master); the others follow from their items or the passives
const tickedSets = damage => damage.sets.filter(s => s.needsText);

// A profile with every value checked against the site's data: anything missing, out of range or of the wrong kind
// becomes the value of a player who has nothing. dropped: how many items it named that this site does not have.
export function cleanProfile(raw, data) {
  const p = obj(raw), X = data.extra, perms = permanentItems(data.damage);
  let dropped = 0;
  const equip = {};
  for (const { slot, cat } of EQUIP_SLOTS) {
    const v = obj(obj(p.equip)[slot]), it = typeof v.item === "string" ? data.byName[v.item] : null;
    if (v.item && !(it && it.cat === cat)) dropped++;
    equip[slot] = it && it.cat === cat ? { item: it.n, lv: whole(v.lv, 0, it.mx, 0) } : { item: "", lv: 0 };
  }
  const own = {}, said = obj(p.perms);
  for (const x of perms) if (said[x.name] === true) own[x.name] = true;
  dropped += Object.keys(said).filter(n => said[n] === true && !own[n]).length;
  const sets = {};
  for (const s of tickedSets(data.damage)) if (obj(p.sets)[s.name] === true) sets[s.name] = true;
  const cls = whole(p.cls, 0, 3, -1);
  // the weapon, and the stones in it: a stone is in a weapon, so a player without one has none
  const w = obj(p.weapon), wit = typeof w.item === "string" ? data.byName[w.item] : null, armed = !!(wit && wit.cat === WEAPON_CAT);
  if (w.item && !armed) dropped++;
  const stones = {}, inWeapon = obj(p.stones), known = weaponStones(data.damage);
  for (const x of known) if (armed && inWeapon[x.name] === true) stones[x.name] = true;
  dropped += Object.keys(inWeapon).filter(n => inWeapon[n] === true && !known.some(x => x.name === n)).length;
  const tal = talismanData(data.damage, data.byName);
  return {
    profile: {
      cls, group: cls >= 0 ? whole(p.group, 0, 1, 0) : 0,
      level: whole(p.level, 1, 120, 1), petLevel: whole(p.petLevel, 1, 120, 1), rank: whole(p.rank, 0, 2, 0),
      stats: Object.fromEntries(STATS.map(k => [k, number(obj(p.stats)[k])])),
      equip,
      alchemy: Object.fromEntries(STONES.map(({ key }) => [key, whole(obj(p.alchemy)[key], 0, 6, 0)])),
      skills: X.skills.map((_, i) => whole(list(p.skills)[i], 0, 10, 0)),
      skins: X.skins.map((_, i) => list(p.skins)[i] === true),
      mountLv: whole(p.mountLv, 1, 30, 1),
      mountSkills: X.mount.skills.map((_, i) => whole(list(p.mountSkills)[i], 0, 10, 0)),
      bio: whole(p.bio, 0, X.biology.length, 0),
      passives: Object.fromEntries(X.passives4.map(k => [k.key, whole(obj(p.passives)[k.key], 0, TOP_PASSIVE, 0)])),
      perms: own, sets,
      weapon: armed ? { item: wit.n, lv: whole(w.lv, 0, wit.mx, 0), avg: typeof w.avg === "number" && w.avg >= WEAPON_AVG[0] && w.avg <= WEAPON_AVG[1] ? Math.round(w.avg * 100) / 100 : 0 } : { item: "", lv: 0, avg: 0 },
      stones,
      talismans: Object.fromEntries(TALISMANS.map(k => [k, tal ? whole(obj(p.talismans)[k], 0, tal.top[k], -1) : -1])),
    },
    dropped,
  };
}

// The profile of the player whose settings these are (settings.ext).
export function profileOf(ext, data) {
  const E = obj(ext), first = v => list(v)[0], X = data.extra;
  return cleanProfile({
    cls: E.cls, group: E.group, level: E.level, petLevel: E.petLevel, rank: E.rank, stats: E.stats, equip: E.equip, alchemy: E.alchemy,
    skills: X.skills.map((_, i) => first(obj(E.skills)[i])),
    skins: E.ownSkins,
    mountLv: first(obj(E.mount).lv),
    mountSkills: X.mount.skills.map((_, i) => first(obj(obj(E.mount).skills)[i])),
    bio: obj(E.bio).from,
    passives: Object.fromEntries(X.passives4.map(k => [k.key, Math.min(first(E[k.key]), TOP_PASSIVE)])),
    perms: E.perms, sets: E.sets, weapon: E.weapon, stones: E.stones, talismans: E.talismans,
  }, data).profile;
}

// ----- the code: the profile as a short list (JSON), in letters that survive a chat message (base64url)
const toText = bytes => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return s; };
const pack = text => btoa(toText(new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unpack = b64 => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));

// The code of a profile. Permanent items and the weapon's stones go by their wiki number where they have one
// (shorter than the name).
export function toCode(profile, data) {
  const p = profile, perms = permanentItems(data.damage);
  return PREFIX + VERSION + "." + pack(JSON.stringify([
    p.cls, p.group, p.level, p.petLevel, p.rank,
    STATS.map(k => p.stats[k]),
    EQUIP_SLOTS.map(({ slot }) => (p.equip[slot].item ? [p.equip[slot].item, p.equip[slot].lv] : 0)),
    STONES.map(({ key }) => p.alchemy[key]),
    p.skills, p.skins.map(v => (v ? 1 : 0)).join(""), p.mountLv, p.mountSkills, p.bio,
    data.extra.passives4.map(k => p.passives[k.key]),
    perms.filter(x => p.perms[x.name]).map(x => x.vnum || x.name),
    Object.keys(p.sets),
    p.weapon.item ? [p.weapon.item, p.weapon.lv, p.weapon.avg] : 0,
    weaponStones(data.damage).filter(x => p.stones[x.name]).map(x => x.vnum || x.name),
    TALISMANS.map(k => p.talismans[k]),
  ]));
}

// Reads a code out of pasted text (other words around it are fine). Returns { profile, dropped, code, old } or
// { error }: "empty", "notCode" (no code in the text), "newer" (made by a later version of the page) or "broken"
// (cut off or changed). old: the code was made before weapons and talismans were in it, so it does not say what
// the player has of those. Never throws.
export function fromCode(text, data) {
  const pasted = String(text == null ? "" : text).trim();
  if (!pasted) return { error: "empty" };
  // a chat program may have broken the code over several lines
  const joined = pasted.replace(/\s+/g, "");
  const found = CODE_SHAPE.test(joined) ? [joined] : pasted.match(/CMP\d+\.[A-Za-z0-9_-]+/);
  if (!found) return { error: "notCode" };
  const code = found[0], version = +code.slice(PREFIX.length, code.indexOf("."));
  if (version > VERSION) return { error: "newer" };
  try {
    const a = JSON.parse(unpack(code.slice(code.indexOf(".") + 1)));
    if (!Array.isArray(a) || a.length !== ENTRIES[version]) return { error: "broken" };
    // what a list of wiki numbers and names says the player has, as { name: true }
    const named = (entries, known, most) => {
      const byVnum = Object.fromEntries(known.filter(x => x.vnum).map(x => [x.vnum, x.name])), out = {};
      for (const v of list(entries).slice(0, most)) out[typeof v === "number" ? byVnum[v] || "#" + v : String(v)] = true;
      return out;
    };
    const said = named(a[14], permanentItems(data.damage), 200), weapon = list(a[16]);
    const { profile, dropped } = cleanProfile({
      cls: a[0], group: a[1], level: a[2], petLevel: a[3], rank: a[4],
      stats: Object.fromEntries(STATS.map((k, i) => [k, list(a[5])[i]])),
      equip: Object.fromEntries(EQUIP_SLOTS.map(({ slot }, i) => { const v = list(list(a[6])[i]); return [slot, { item: v[0], lv: v[1] }]; })),
      alchemy: Object.fromEntries(STONES.map(({ key }, i) => [key, list(a[7])[i]])),
      skills: a[8], skins: String(a[9]).split("").map(c => c === "1"), mountLv: a[10], mountSkills: a[11], bio: a[12],
      passives: Object.fromEntries(data.extra.passives4.map((k, i) => [k.key, list(a[13])[i]])),
      perms: said,
      sets: Object.fromEntries(list(a[15]).slice(0, 50).map(n => [String(n), true])),
      weapon: { item: weapon[0], lv: weapon[1], avg: weapon[2] },
      stones: named(a[17], weaponStones(data.damage), 50),
      talismans: Object.fromEntries(TALISMANS.map((k, i) => [k, list(a[18])[i]])),
    }, data);
    return { profile, dropped, code, old: version < VERSION };
  } catch (e) {
    return { error: "broken" };
  }
}

// The other players kept in the settings ([{ name, code }]): only entries that look like one, at most MAX_OTHERS.
export function cleanOthers(saved) {
  const out = [];
  for (const o of list(saved)) {
    if (out.length >= MAX_OTHERS) break;
    if (o && typeof o.name === "string" && typeof o.code === "string" && o.code.length <= 4000 && CODE_SHAPE.test(o.code)) out.push({ name: o.name.slice(0, NAME_LENGTH), code: o.code });
  }
  return out;
}

// ----- the comparison
// Whether the item `from` becomes `to` by transmuting it, once or more.
function evolvesInto(byName, from, to) {
  for (let it = byName[from], n = 0; it && it.evo && n < 20; it = byName[it.evo], n++) if (it.evo === to) return true;
  return false;
}
const higher = (a, b) => (a > b ? "a" : b > a ? "b" : null);
function equipAhead(byName, a, b) {
  if (a.item === b.item) return higher(a.lv, b.lv);
  if (!a.item || !b.item) return a.item ? "a" : "b";
  return evolvesInto(byName, a.item, b.item) ? "b" : evolvesInto(byName, b.item, a.item) ? "a" : null;
}

// What the page shows for players a and b: [{ id, rows: [{ id, kind, label, icon?, a, b, same, ahead }] }].
// label: { key } (a text key) or { name } (an item or skill name); kind says how a and b are written; ahead: "a", "b"
// or null (the same, or different with neither ahead, like two classes). Only what the Damage tab counts is listed.
// old: one of the two comes from a code that does not say the weapon and talismans (fromCode), so those are left out.
export function compareProfiles(a, b, data, old = false) {
  const X = data.extra, damage = data.damage;
  const tal = talismanData(damage, data.byName), armed = p => !!p.weapon.item;
  // the average damage rolled on the weapon: nothing to say without a weapon, and a weapon is ahead of none
  const avg = p => (armed(p) ? p.weapon.avg : null), lowest = p => talismanSet(tal, p.talismans).level;
  const worn = p => ({ item: p.weapon.item, lv: p.weapon.lv });
  const row = (id, kind, label, va, vb, ahead, icon) => ({ id, kind, label, icon, a: va, b: vb, same: JSON.stringify(va) === JSON.stringify(vb), ahead: ahead === undefined ? higher(va, vb) : ahead });
  const key = k => ({ key: k }), name = n => ({ name: n });
  const flag = (id, label, va, vb, icon) => row(id, "flag", label, va, vb, higher(+va, +vb), icon);
  const perms = permanentItems(damage);
  return [
    { id: "basics", rows: [
      row("cls", "cls", key("cmp.cls"), a.cls, b.cls, null),
      row("group", "group", key("dmg.group"), [a.cls, a.group], [b.cls, b.group], null),
      row("level", "num", key("dmg.level"), a.level, b.level),
      row("petLevel", "num", key("dmg.petLevel"), a.petLevel, b.petLevel),
      row("rank", "rank", key("dmg.rank"), a.rank, b.rank),
    ] },
    { id: "stats", rows: [
      ...PCT_STATS.map(k => row("stat-" + k, "pct", key("dmg.stat." + k), a.stats[k], b.stats[k])),
      ...POINT_STATS.map(k => row("stat-" + k, "num", key("dmg.stat." + k), a.stats[k], b.stats[k])),
    ] },
    { id: "equip", rows: EQUIP_SLOTS.map(({ slot }) => row("slot-" + slot, "equip", key("dmg.slot." + slot), a.equip[slot], b.equip[slot], equipAhead(data.byName, a.equip[slot], b.equip[slot]))) },
    !old && { id: "weapon", rows: [
      row("weapon", "equip", key("dmg.slot.weapon"), worn(a), worn(b), equipAhead(data.byName, worn(a), worn(b))),
      row("weaponAvg", "avg", key("dmg.weaponAvg"), avg(a), avg(b), armed(a) && armed(b) ? higher(avg(a), avg(b)) : armed(a) ? "a" : armed(b) ? "b" : null),
      ...weaponStones(damage).map(x => flag("wstone-" + (x.vnum || x.name), name(x.name), !!a.stones[x.name], !!b.stones[x.name])),
    ] },
    // each talisman by its level, then the set: the lowest level of the six (-1 while one is missing)
    !old && tal && { id: "talismans", rows: [
      ...TALISMANS.map(k => row("talisman-" + k, "plus", name(tal.items[k]), a.talismans[k], b.talismans[k], undefined, { name: tal.items[k] })),
      row("talismanSet", "plus", key("dmg.now.src.talisman"), lowest(a), lowest(b)),
    ] },
    { id: "alchemy", rows: STONES.map(({ key: k }) => row("stone-" + k, "stone", key("dmg.stone." + k), [k, a.alchemy[k]], [k, b.alchemy[k]], higher(a.alchemy[k], b.alchemy[k]))) },
    { id: "pet", rows: [
      ...X.skills.map((sk, i) => sectionOf(sk.bonus) && row("pet-" + i, "skill", name(sk.name), a.skills[i], b.skills[i])),
      ...X.skins.map((sk, i) => sectionOf(sk.bonus) && flag("skin-" + i, name(sk.name), a.skins[i], b.skins[i])),
    ].filter(Boolean) },
    { id: "mount", rows: [
      row("mountLv", "num", key("dmg.mountLevel"), a.mountLv, b.mountLv),
      ...X.mount.skills.map((sk, i) => sectionOf(sk.bonus) && row("mount-" + i, "skill", name(sk.name), a.mountSkills[i], b.mountSkills[i])),
      row("bio", "bio", key("dmg.bio"), a.bio, b.bio),
    ].filter(Boolean) },
    { id: "passives", rows: X.passives4.map(p => row("passive-" + p.key, "passive", name(p.name), a.passives[p.key], b.passives[p.key])) },
    { id: "perms", rows: [
      ...perms.map(x => flag("perm-" + (x.vnum || x.name), name(x.name), !!a.perms[x.name], !!b.perms[x.name], { name: x.name, vnum: x.vnum })),
      // a set made of items: how many of them each player has
      ...damage.sets.filter(s => s.items).map(s => {
        const count = p => s.items.filter(n => p.perms[n]).length;
        return row("set-" + s.name, "count", name(s.name), [count(a), s.items.length], [count(b), s.items.length], higher(count(a), count(b)));
      }),
      ...tickedSets(damage).map(s => flag("set-" + s.name, name(s.name), !!a.sets[s.name], !!b.sets[s.name])),
    ] },
  ].filter(Boolean);
}

// How many rows each player is ahead in, how many are the same, and how many only differ.
export function tally(groups) {
  const t = { a: 0, b: 0, same: 0, other: 0 };
  for (const g of groups) for (const r of g.rows) t[r.same ? "same" : r.ahead || "other"]++;
  return t;
}
