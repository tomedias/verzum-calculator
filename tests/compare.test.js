// Checks for the Compare tab: a player's code (making it, reading it back, refusing a bad one) and the comparison of
// two players. No test library: open tests/compare.html through a static server (see index.html).
import { profileOf, cleanProfile, toCode, fromCode, cleanOthers, compareProfiles, tally, MAX_OTHERS, NAME_LENGTH } from "../src/lib/compare.js";
import { EQUIP_SLOTS, STONES, TALISMANS, WEAPON_CAT, permanentItems, weaponStones, talismanData } from "../src/lib/damage/steps.js";
import { mergeSettings } from "../src/store/settings.js";
import { data, fresh } from "./fixture.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const perms = permanentItems(data.damage), stones = weaponStones(data.damage), tal = talismanData(data.damage, data.byName);
const sword = data.items.filter(i => i.cat === WEAPON_CAT).sort((a, b) => b.n.length - a.n.length)[0];
// A player with everything: the longest item name of each slot at its top level, every permanent item, every skin,
// the weapon with the longest name with every stone in it, and every talisman at its top level.
function full() {
  const s = fresh(), E = s.ext;
  Object.assign(E, { cls: 3, group: 1, level: 120, petLevel: 120, rank: 2 });
  E.stats = { monsters: 123.45, metins: 98.7, bosses: 76.5, dungeons: 54.32, avg: 21.5, mm: 33.25, attack: 12345, str: 90, int: 120, dex: 45, vit: 60 };
  for (const { slot, cat } of EQUIP_SLOTS) {
    const it = data.items.filter(i => i.cat === cat).sort((a, b) => b.n.length - a.n.length)[0];
    E.equip[slot] = { item: it.n, lv: it.mx };
  }
  for (const { key } of STONES) E.alchemy[key] = 6;
  for (const i in E.skills) E.skills[i] = [10, 10];
  E.ownSkins = E.ownSkins.map(() => true);
  E.mount.lv = [30, 30];
  for (const i in E.mount.skills) E.mount.skills[i] = [10, 10];
  E.bio.from = data.extra.biology.length;
  for (const p of data.extra.passives4) E[p.key] = [40, 40];
  for (const x of perms) E.perms[x.name] = true;
  for (const set of data.damage.sets) if (set.needsText) E.sets[set.name] = true;
  E.weapon = { item: sword.n, lv: sword.mx, avg: 55 };
  for (const x of stones) E.stones[x.name] = true;
  for (const k of TALISMANS) E.talismans[k] = tal.top[k];
  return s;
}
// the profile of a first visit with this weapon, these stones and these talismans
function having({ weapon, stones: st, talismans } = {}) {
  const s = fresh();
  if (weapon) s.ext.weapon = weapon;
  if (st) for (const n of st) s.ext.stones[n] = true;
  if (talismans) Object.assign(s.ext.talismans, talismans);
  return profileOf(s.ext, data);
}
const mine = () => profileOf(fresh().ext, data), theirs = () => profileOf(full().ext, data);
const rowsOf = groups => Object.fromEntries(groups.flatMap(g => g.rows).map(r => [r.id, r]));

// ----- the code
check("the code of a first visit reads back as the same player", () => {
  const p = mine(), r = fromCode(toCode(p, data), data);
  ok(!r.error && r.dropped === 0 && same(r.profile, p), JSON.stringify(r));
});
check("the code of a player with everything reads back as the same player", () => {
  const p = theirs(), r = fromCode(toCode(p, data), data);
  ok(!r.error && r.dropped === 0, JSON.stringify(r.error || r.dropped));
  ok(same(r.profile, p), "the profile changed");
  ok(Object.keys(p.perms).length === perms.length && p.skins.every(Boolean) && p.equip.armour.item && p.stats.monsters === 123.45 && p.bio === data.extra.biology.length, "the full player is not full");
  ok(stones.length > 0 && tal && p.weapon.item === sword.n && p.weapon.lv === sword.mx && p.weapon.avg === 55 && Object.keys(p.stones).length === stones.length && TALISMANS.every(k => p.talismans[k] === tal.top[k] && tal.top[k] > 0), "the full player has no weapon, stones or talismans: " + JSON.stringify([p.weapon, p.stones, p.talismans]));
});
check("a code fits in one chat message (under 1,000 characters) and uses only letters, digits, - and _", () => {
  const code = toCode(theirs(), data);
  ok(code.length < 1000, code.length + " characters");
  ok(/^CMP2\.[A-Za-z0-9_-]+$/.test(code), code);
});
check("a code holds nothing but what the Damage tab's card holds", () => {
  const s = full();
  s.budget = 987654321987; s.prices[data.allm[0]] = 192837465;
  const text = atob(toCode(profileOf(s.ext, data), data).slice(5).replace(/-/g, "+").replace(/_/g, "/"));
  ok(!text.includes("987654321987") && !text.includes("192837465"), "Yang or a price is in the code");
});
check("words around a code, and a code broken over lines, are fine", () => {
  const p = theirs(), code = toCode(p, data);
  ok(same(fromCode("here is mine: " + code + " thanks!", data).profile, p), "words around it");
  ok(same(fromCode("\n  " + code + "\n", data).profile, p), "spaces around it");
  ok(same(fromCode(code.slice(0, 80) + "\n" + code.slice(80, 300) + " \n" + code.slice(300), data).profile, p), "broken over lines");
  ok(fromCode(code, data).code === code, "the code read is given back");
});
check("nothing pasted, other text, a later version and a cut-off code each say what is wrong", () => {
  const code = toCode(theirs(), data);
  ok(fromCode("", data).error === "empty" && fromCode("   \n", data).error === "empty" && fromCode(null, data).error === "empty", "empty");
  ok(fromCode("hello there", data).error === "notCode" && fromCode("CMP.abc", data).error === "notCode", "notCode");
  ok(fromCode("CMP3." + code.slice(5), data).error === "newer", "newer");
  for (const cut of [6, 20, code.length >> 1, code.length - 9, code.length - 1]) ok(fromCode(code.slice(0, cut), data).error === "broken", "cut at " + cut + ": " + JSON.stringify(fromCode(code.slice(0, cut), data).error));
  ok(fromCode("CMP1.!!!!", data).error === "notCode" && fromCode("CMP1.AAAA", data).error === "broken", "not a list");
});
const codeOf = list => "CMP2." + btoa(unescape(encodeURIComponent(JSON.stringify(list)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
// the code a page made before weapons and talismans were in it: version 1, without the last three entries
const oldCodeOf = list => codeOf(list.slice(0, 16)).replace("CMP2.", "CMP1.");
const listOf = p => JSON.parse(decodeURIComponent(escape(atob(toCode(p, data).slice(5).replace(/-/g, "+").replace(/_/g, "/")))));
check("items this site does not have are left out and counted", () => {
  const a = listOf(theirs());
  a[6][0] = ["Sword of another server", 9];                       // helmet: unknown item
  a[6][1] = [data.items.find(i => i.cat === "Shoes").n, 3];       // armour slot: a pair of shoes
  a[14] = a[14].slice(2).concat([999999999, "Fish of another server"]);
  const r = fromCode(codeOf(a), data);
  ok(!r.error, r.error);
  ok(r.dropped === 4, "dropped " + r.dropped);
  ok(r.profile.equip.helmet.item === "" && r.profile.equip.armour.item === "" && r.profile.equip.shield.item !== "", "slots");
  ok(Object.keys(r.profile.perms).length === perms.length - 2, "permanent items: " + Object.keys(r.profile.perms).length);
  ok(r.profile.weapon.item === sword.n && Object.keys(r.profile.stones).length === stones.length, "the weapon and its stones stay");
});
check("a weapon or a stone this site does not have is left out and counted, and stones go with their weapon", () => {
  const a = listOf(theirs());
  ok(same(a[16], [sword.n, sword.mx, 55]) && a[17].length === stones.length && a[18].length === 6, "the code's last three: " + JSON.stringify(a.slice(16)));
  const read = change => { const b = a.slice(); change(b); return fromCode(codeOf(b), data); };
  let r = read(b => { b[17] = a[17].slice(1).concat([999999999, "Stone of another server"]); });
  ok(!r.error && r.dropped === 2 && Object.keys(r.profile.stones).length === stones.length - 1 && r.profile.weapon.item === sword.n, "unknown stones: " + JSON.stringify([r.dropped, r.profile.stones]));
  for (const w of [["Sword of another server", 9, 30], [data.items.find(i => i.cat === "Shoes").n, 3, 10]]) {
    r = read(b => { b[16] = w; });
    ok(!r.error && r.dropped === 1 && same(r.profile.weapon, { item: "", lv: 0, avg: 0 }) && same(r.profile.stones, {}), w[0] + ": " + JSON.stringify([r.dropped, r.profile.weapon, r.profile.stones]));
  }
  r = read(b => { b[16] = 0; });
  ok(!r.error && r.dropped === 0 && r.profile.weapon.item === "" && same(r.profile.stones, {}), "no weapon: " + JSON.stringify([r.dropped, r.profile.stones]));
  ok(same(having({ stones: [stones[0].name] }).stones, {}) && same(having({ weapon: { item: sword.n, lv: 0, avg: 0 }, stones: [stones[0].name] }).stones, { [stones[0].name]: true }), "ticked stones without a weapon");
});
check("values out of range or of the wrong kind become those of a player with nothing", () => {
  const blank = mine(), a = listOf(theirs());
  const bad = [999, -3, 1.5, "7", null, {}, [], true, 1e99];
  for (const v of bad) {
    const b = a.slice();
    b[0] = v; b[1] = v; b[2] = v; b[3] = v; b[4] = v; b[10] = v; b[12] = v;
    b[5] = a[5].map(() => (typeof v === "number" && Math.abs(v) <= 1e7 ? "x" : v));
    b[16] = [a[16][0], v, v]; b[17] = v; b[18] = a[18].map(() => v);
    b[6] = a[6].map(x => [x[0], v]); b[7] = a[7].map(() => v); b[8] = a[8].map(() => v); b[11] = a[11].map(() => v); b[13] = a[13].map(() => v);
    const r = fromCode(codeOf(b), data);
    ok(!r.error, JSON.stringify(v) + ": " + r.error);
    const p = r.profile;
    for (const k of ["cls", "group", "level", "petLevel", "rank", "mountLv", "bio"]) ok(p[k] === blank[k], JSON.stringify(v) + " " + k + " = " + p[k]);
    ok(same(p.stats, blank.stats) && same(p.alchemy, blank.alchemy) && same(p.skills, blank.skills) && same(p.mountSkills, blank.mountSkills) && same(p.passives, blank.passives), JSON.stringify(v) + " lists");
    ok(EQUIP_SLOTS.every(({ slot }) => p.equip[slot].lv === 0 && p.equip[slot].item), JSON.stringify(v) + " equipment levels");
    // the average damage on a weapon is any number from -100 to 500
    ok(p.weapon.item === sword.n && p.weapon.lv === 0 && p.weapon.avg === (typeof v === "number" && v >= -100 && v <= 500 ? v : 0), JSON.stringify(v) + " weapon: " + JSON.stringify(p.weapon));
    ok(same(p.stones, {}) && same(p.talismans, blank.talismans) && TALISMANS.every(k => blank.talismans[k] === -1), JSON.stringify(v) + " stones and talismans: " + JSON.stringify([p.stones, p.talismans]));
  }
});
check("a code of any other shape never breaks the page", () => {
  const long = [0, 0, 1, 1, 0, null, null, null, null, null, 1, null, 0, null, Array(5000).fill(1), Array(5000).fill("a")];
  const shapes = [[], {}, "text", 5, null, Array(15).fill(0), Array(17).fill(0), Array(18).fill(0), Array(20).fill(0), long, [...long, Array(5000).fill("b"), Array(5000).fill(1), Array(5000).fill(9)]];
  for (const n of [16, 19]) shapes.push(Array(n).fill(null), Array(n).fill({}), Array(n).fill("x"), Array(n).fill([[[[]]]]), Array(n).fill(0));
  const blank = mine();
  // each shape as a code of this version and of the one before
  for (const s of shapes) for (const code of [codeOf(s), codeOf(s).replace("CMP2.", "CMP1.")]) {
    const r = fromCode(code, data);
    ok(r.error === "broken" || (r.profile && same(Object.keys(r.profile), Object.keys(blank))), code.slice(0, 5) + " " + JSON.stringify(s).slice(0, 40) + ": " + JSON.stringify(r).slice(0, 80));
    if (r.profile) { compareProfiles(blank, r.profile, data); compareProfiles(r.profile, blank, data, true); }
  }
  ok(fromCode(codeOf(Array(16).fill(0)), data).error === "broken" && fromCode(codeOf(Array(19).fill(0)).replace("CMP2.", "CMP1."), data).error === "broken", "a code with the entries of the other version");
  ok(fromCode(codeOf(Array(16).fill(0)).replace("CMP2.", "CMP0."), data).error === "broken", "version 0");
  ok(same(cleanProfile(undefined, data).profile, blank) && same(cleanProfile("x", data).profile, blank), "cleanProfile of nothing");
});
check("a group only counts once a class is chosen", () => {
  const a = listOf(mine());
  a[0] = -1; a[1] = 1;
  ok(fromCode(codeOf(a), data).profile.group === 0, "group without a class");
});

check("a code made before weapons and talismans were in it still reads, and those are then not compared", () => {
  const p = theirs(), r = fromCode(oldCodeOf(listOf(p)), data);
  ok(!r.error && r.dropped === 0 && r.old === true, JSON.stringify([r.error, r.dropped, r.old]));
  ok(same(r.profile.weapon, { item: "", lv: 0, avg: 0 }) && same(r.profile.stones, {}) && TALISMANS.every(k => r.profile.talismans[k] === -1), "an old code has a weapon or talismans");
  ok(same({ ...r.profile, weapon: p.weapon, stones: p.stones, talismans: p.talismans }, p), "the rest of the player changed");
  ok(fromCode(toCode(p, data), data).old === false, "a code of today is not old");
  const ids = g => g.map(x => x.id).join();
  ok(!/weapon|talismans/.test(ids(compareProfiles(mine(), r.profile, data, r.old))), "compared all the same: " + ids(compareProfiles(mine(), r.profile, data, r.old)));
  ok(/weapon/.test(ids(compareProfiles(mine(), p, data))) && /talismans/.test(ids(compareProfiles(mine(), p, data, false))), "a code of today is not compared");
  ok(cleanOthers([{ name: "Ana", code: oldCodeOf(listOf(p)) }]).length === 1, "a saved player with an old code is kept");
});

// ----- the players kept in the settings
check("saved players: only names with a code are kept, names cut to length, at most " + MAX_OTHERS, () => {
  const code = toCode(mine(), data);
  const kept = cleanOthers([{ name: "A", code }, { name: "x".repeat(99), code }, { name: 5, code }, { name: "B", code: "nope" }, { name: "C" }, null, "x", { name: "D", code: code + " <b>" }]);
  ok(kept.length === 2 && kept[0].name === "A" && kept[1].name.length === NAME_LENGTH, JSON.stringify(kept.map(o => o.name)));
  ok(cleanOthers(Array(MAX_OTHERS + 9).fill({ name: "A", code })).length === MAX_OTHERS, "more than " + MAX_OTHERS);
  ok(cleanOthers(undefined).length === 0 && cleanOthers({}).length === 0, "nothing saved");
});
check("saved settings keep the players, and a first visit has none", () => {
  const code = toCode(theirs(), data), s = fresh();
  ok(same(s.others, []), "first visit");
  ok(same(mergeSettings(s, { others: [{ name: "Ana", code }, { name: "bad", code: 7 }] }, data).others, [{ name: "Ana", code }]), "kept");
  ok(same(mergeSettings(s, { others: "x" }, data).others, []) && same(mergeSettings(s, {}, data).others, []), "broken or missing");
});

// ----- the comparison
check("a player compared with themselves: every row the same, nobody ahead", () => {
  for (const p of [mine(), theirs()]) {
    const g = compareProfiles(p, p, data), t = tally(g);
    ok(g.flatMap(x => x.rows).every(r => r.same && !r.ahead), "a row differs");
    ok(t.a === 0 && t.b === 0 && t.other === 0 && t.same === g.flatMap(x => x.rows).length, JSON.stringify(t));
  }
});
check("every row has an id of its own, and the groups are the card's", () => {
  const g = compareProfiles(mine(), theirs(), data), ids = g.flatMap(x => x.rows).map(r => r.id);
  ok(new Set(ids).size === ids.length, "an id twice");
  ok(g.map(x => x.id).join() === "basics,stats,equip,weapon,talismans,alchemy,pet,mount,passives,perms" && g.every(x => x.rows.length > 0), g.map(x => x.id + ":" + x.rows.length).join());
});
check("the player with everything is ahead wherever there is more to have", () => {
  const g = compareProfiles(mine(), theirs(), data), r = rowsOf(g), t = tally(g);
  for (const id of ["level", "petLevel", "rank", "stat-monsters", "stat-attack", "slot-armour", "stone-jade", "mountLv", "bio", "passive-lead", "perm-" + perms[0].vnum, "set-Herbalist", "set-Skill Master",
    "weapon", "weaponAvg", ...stones.map(x => "wstone-" + x.vnum), ...TALISMANS.map(k => "talisman-" + k), "talismanSet"]) ok(r[id] && r[id].ahead === "b" && !r[id].same, id + ": " + JSON.stringify(r[id]));
  ok(!r.cls.same && r.cls.ahead === null && !r.group.same && r.group.ahead === null, "a class is never ahead of another");
  ok(t.a === 0 && t.other === 2 && t.b > 30, JSON.stringify(t));
  const back = tally(compareProfiles(theirs(), mine(), data));
  ok(back.a === t.b && back.b === 0, "the other way round: " + JSON.stringify(back));
});
check("only what the Damage tab counts is listed", () => {
  const r = rowsOf(compareProfiles(mine(), theirs(), data));
  data.extra.skills.forEach((sk, i) => ok(!!r["pet-" + i] === /monsters|Metin|Magic\/melee|critical/i.test(sk.bonus), sk.name));
  ok(r["set-Herbalist"].kind === "count" && same(r["set-Herbalist"].b, [8, 8]) && same(r["set-Herbalist"].a, [0, 8]), "Herbalist: " + JSON.stringify(r["set-Herbalist"]));
  ok(!r["set-Passive Master"], "Passive Master follows from the passives");
});
check("equipment: the same item goes by level, a transmuted item is ahead, two unrelated items are only different", () => {
  const base = data.items.find(i => i.evo && data.byName[i.evo] && data.byName[data.byName[i.evo].evo]);
  const next = data.byName[base.evo], last = data.byName[next.evo];
  const slot = EQUIP_SLOTS.find(s => s.cat === base.cat).slot;
  const other = data.items.find(i => i.cat === base.cat && ![base.n, next.n, last.n].includes(i.n) && !i.evo && !data.items.some(j => j.evo === i.n));
  const cmp = (a, b) => { const pa = mine(), pb = mine(); pa.equip[slot] = a; pb.equip[slot] = b; return rowsOf(compareProfiles(pa, pb, data))["slot-" + slot]; };
  ok(cmp({ item: base.n, lv: 3 }, { item: base.n, lv: 5 }).ahead === "b" && cmp({ item: base.n, lv: 5 }, { item: base.n, lv: 3 }).ahead === "a", "level");
  ok(cmp({ item: base.n, lv: 9 }, { item: next.n, lv: 0 }).ahead === "b" && cmp({ item: last.n, lv: 0 }, { item: base.n, lv: 9 }).ahead === "a", "transmuted (" + base.n + " → " + last.n + ")");
  ok(cmp({ item: "", lv: 0 }, { item: base.n, lv: 0 }).ahead === "b" && cmp({ item: base.n, lv: 0 }, { item: "", lv: 0 }).ahead === "a", "an empty slot");
  if (other) { const r = cmp({ item: base.n, lv: 9 }, { item: other.n, lv: 0 }); ok(r.ahead === null && !r.same, "unrelated (" + other.n + ")"); }
  ok(cmp({ item: base.n, lv: 2 }, { item: base.n, lv: 2 }).same, "the same");
});
check("weapon: the same weapon goes by level, a player without one is behind, and the stones are the ones in it", () => {
  const w = (lv, avg) => ({ item: sword.n, lv, avg });
  const rows = (a, b) => rowsOf(compareProfiles(having(a), having(b), data));
  let r = rows({ weapon: w(3, 20) }, { weapon: w(5, 40), stones: [stones[0].name] });
  ok(r.weapon.kind === "equip" && same(r.weapon.a, { item: sword.n, lv: 3 }) && r.weapon.ahead === "b", "level: " + JSON.stringify(r.weapon));
  ok(r.weaponAvg.a === 20 && r.weaponAvg.b === 40 && r.weaponAvg.ahead === "b", "average damage: " + JSON.stringify(r.weaponAvg));
  ok(r["wstone-" + stones[0].vnum].ahead === "b" && r["wstone-" + stones[1].vnum].same, "stones: " + JSON.stringify(r["wstone-" + stones[0].vnum]));
  r = rows({ weapon: w(5, 40) }, { weapon: w(5, 40) });
  ok(r.weapon.same && r.weaponAvg.same && !r.weapon.ahead && !r.weaponAvg.ahead, "the same weapon");
  // a weapon with less than no average damage is still ahead of no weapon
  r = rows({}, { weapon: w(0, -10) });
  ok(r.weapon.ahead === "b" && r.weaponAvg.a === null && r.weaponAvg.b === -10 && r.weaponAvg.ahead === "b" && !r.weaponAvg.same, "no weapon: " + JSON.stringify(r.weaponAvg));
  r = rows({ weapon: w(0, 0) }, {});
  ok(r.weapon.ahead === "a" && r.weaponAvg.ahead === "a", "no weapon, the other way round: " + JSON.stringify(r.weaponAvg));
  r = rows({}, {});
  ok(r.weapon.same && r.weaponAvg.same && stones.every(x => r["wstone-" + x.vnum].same), "nobody has a weapon");
  const other = data.items.find(i => i.cat === WEAPON_CAT && i.n !== sword.n && !i.evo && !data.items.some(j => j.evo === i.n) && !data.items.some(j => j.evo === sword.n && j.n === i.n));
  if (other) { r = rows({ weapon: w(9, 0) }, { weapon: { item: other.n, lv: 0, avg: 0 } }); ok(r.weapon.ahead === null && !r.weapon.same, "two unrelated weapons (" + other.n + ")"); }
});
check("talismans: each goes by its level, and the set is the lowest of the six, none while one is missing", () => {
  const all = lv => Object.fromEntries(TALISMANS.map(k => [k, lv]));
  const top = tal.top.fire, rows = (a, b) => rowsOf(compareProfiles(having({ talismans: a }), having({ talismans: b }), data));
  ok(top >= 10, "the fire talisman only goes to +" + top);
  let r = rows({ ...all(top - 5), fire: top }, { ...all(top - 5), earth: -1 });
  ok(r["talisman-fire"].kind === "plus" && r["talisman-fire"].a === top && r["talisman-fire"].b === top - 5 && r["talisman-fire"].ahead === "a", "fire: " + JSON.stringify(r["talisman-fire"]));
  ok(r["talisman-earth"].b === -1 && r["talisman-earth"].ahead === "a" && r["talisman-ice"].same, "earth: " + JSON.stringify(r["talisman-earth"]));
  ok(r.talismanSet.a === top - 5 && r.talismanSet.b === -1 && r.talismanSet.ahead === "a", "the set: " + JSON.stringify(r.talismanSet));
  r = rows(all(top - 5), all(top));
  ok(r.talismanSet.a === top - 5 && r.talismanSet.b === top && r.talismanSet.ahead === "b" && TALISMANS.every(k => r["talisman-" + k].ahead === "b"), "all six higher");
  r = rows({}, {});
  ok(r.talismanSet.same && r.talismanSet.a === -1 && TALISMANS.every(k => r["talisman-" + k].same), "nobody has one");
  ok(cleanProfile({ talismans: { ...all(3), fire: top + 1, ice: 2.5, dark: "4" } }, data).profile.talismans.fire === -1 && cleanProfile({ talismans: { ice: 2.5, dark: "4", wind: 3 } }, data).profile.talismans.ice === -1 && cleanProfile({ talismans: { dark: "4", wind: 3 } }, data).profile.talismans.wind === 3, "a level the talisman does not have");
  for (const k of TALISMANS) ok(r["talisman-" + k].label.name === tal.items[k] && r["talisman-" + k].icon.name === tal.items[k], k + " is not named after its item");
});
check("a site without talismans or weapon stones leaves those rows out", () => {
  const bare = { ...data, damage: { ...data.damage, talismans: null, stones: null } };
  const p = cleanProfile({ weapon: { item: sword.n, lv: 1, avg: 5 }, stones: { [stones[0].name]: true }, talismans: { fire: 3 } }, bare);
  ok(p.profile.weapon.item === sword.n && same(p.profile.stones, {}) && p.profile.talismans.fire === -1 && p.dropped === 1, JSON.stringify(p));
  const g = compareProfiles(p.profile, p.profile, bare);
  ok(!g.some(x => x.id === "talismans") && g.find(x => x.id === "weapon").rows.map(r => r.id).join() === "weapon,weaponAvg", g.map(x => x.id).join());
  const r = fromCode(toCode(p.profile, bare), bare);
  ok(!r.error && same(r.profile, p.profile), "its code does not read back");
});

// ----- texts
check("every Compare text is in both languages, and the tab has a name", () => {
  const keys = Object.keys(en).filter(k => k.startsWith("cmp."));
  ok(keys.length > 20, "only " + keys.length + " texts");
  for (const k of keys) ok(pt[k], "pt missing " + k);
  for (const k of Object.keys(pt).filter(k => k.startsWith("cmp."))) ok(en[k], "en missing " + k);
  ok(en["tab.compare"] && pt["tab.compare"], "tab.compare");
  for (const g of compareProfiles(mine(), theirs(), data)) {
    ok(en["cmp.group." + g.id] && pt["cmp.group." + g.id], "cmp.group." + g.id);
    for (const r of g.rows) if (r.label.key) ok(en[r.label.key] && pt[r.label.key], r.label.key);
  }
  for (const e of ["empty", "notCode", "newer", "broken"]) ok(en["cmp.err." + e] && pt["cmp.err." + e], "cmp.err." + e);
  // a code no longer starts with CMP1, so no text may say it does
  for (const k of keys) ok(!/CMP1/.test(en[k]) && !/CMP1/.test(pt[k]), k + " still says CMP1");
  ok(en["cmp.old"].includes("{name}") && pt["cmp.old"].includes("{name}"), "cmp.old");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
