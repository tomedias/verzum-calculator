// Checks for the Compare tab: a player's code (making it, reading it back, refusing a bad one) and the comparison of
// two players. No test library: open tests/compare.html through a static server (see index.html).
import { profileOf, cleanProfile, toCode, fromCode, cleanOthers, compareProfiles, tally, MAX_OTHERS, NAME_LENGTH } from "../src/lib/compare.js";
import { EQUIP_SLOTS, STONES, permanentItems } from "../src/lib/damage/steps.js";
import { mergeSettings } from "../src/store/settings.js";
import { data, fresh } from "./fixture.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const perms = permanentItems(data.damage);
// A player with everything: the longest item name of each slot at its top level, every permanent item, every skin.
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
  return s;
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
});
check("a code fits in one chat message (under 1,000 characters) and uses only letters, digits, - and _", () => {
  const code = toCode(theirs(), data);
  ok(code.length < 1000, code.length + " characters");
  ok(/^CMP1\.[A-Za-z0-9_-]+$/.test(code), code);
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
  ok(fromCode("CMP2." + code.slice(5), data).error === "newer", "newer");
  for (const cut of [6, 20, code.length >> 1, code.length - 9, code.length - 1]) ok(fromCode(code.slice(0, cut), data).error === "broken", "cut at " + cut + ": " + JSON.stringify(fromCode(code.slice(0, cut), data).error));
  ok(fromCode("CMP1.!!!!", data).error === "notCode" && fromCode("CMP1.AAAA", data).error === "broken", "not a list");
});
const codeOf = list => "CMP1." + btoa(unescape(encodeURIComponent(JSON.stringify(list)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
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
});
check("values out of range or of the wrong kind become those of a player with nothing", () => {
  const blank = mine(), a = listOf(theirs());
  const bad = [999, -3, 1.5, "7", null, {}, [], true, 1e99];
  for (const v of bad) {
    const b = a.slice();
    b[0] = v; b[1] = v; b[2] = v; b[3] = v; b[4] = v; b[10] = v; b[12] = v;
    b[5] = a[5].map(() => (typeof v === "number" && Math.abs(v) <= 1e7 ? "x" : v));
    b[6] = a[6].map(x => [x[0], v]); b[7] = a[7].map(() => v); b[8] = a[8].map(() => v); b[11] = a[11].map(() => v); b[13] = a[13].map(() => v);
    const r = fromCode(codeOf(b), data);
    ok(!r.error, JSON.stringify(v) + ": " + r.error);
    const p = r.profile;
    for (const k of ["cls", "group", "level", "petLevel", "rank", "mountLv", "bio"]) ok(p[k] === blank[k], JSON.stringify(v) + " " + k + " = " + p[k]);
    ok(same(p.stats, blank.stats) && same(p.alchemy, blank.alchemy) && same(p.skills, blank.skills) && same(p.mountSkills, blank.mountSkills) && same(p.passives, blank.passives), JSON.stringify(v) + " lists");
    ok(EQUIP_SLOTS.every(({ slot }) => p.equip[slot].lv === 0 && p.equip[slot].item), JSON.stringify(v) + " equipment levels");
  }
});
check("a code of any other shape never breaks the page", () => {
  const shapes = [[], {}, "text", 5, null, Array(16).fill(null), Array(16).fill({}), Array(16).fill("x"), Array(16).fill([[[[]]]]), Array(15).fill(0), Array(17).fill(0),
    [0, 0, 1, 1, 0, null, null, null, null, null, 1, null, 0, null, Array(5000).fill(1), Array(5000).fill("a")]];
  const blank = mine();
  for (const s of shapes) {
    const r = fromCode(codeOf(s), data);
    ok(r.error === "broken" || (r.profile && same(Object.keys(r.profile), Object.keys(blank))), JSON.stringify(s).slice(0, 40) + ": " + JSON.stringify(r).slice(0, 80));
    if (r.profile) compareProfiles(blank, r.profile, data);
  }
  ok(same(cleanProfile(undefined, data).profile, blank) && same(cleanProfile("x", data).profile, blank), "cleanProfile of nothing");
});
check("a group only counts once a class is chosen", () => {
  const a = listOf(mine());
  a[0] = -1; a[1] = 1;
  ok(fromCode(codeOf(a), data).profile.group === 0, "group without a class");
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
  ok(g.map(x => x.id).join() === "basics,stats,equip,alchemy,pet,mount,passives,perms" && g.every(x => x.rows.length > 0), g.map(x => x.id + ":" + x.rows.length).join());
});
check("the player with everything is ahead wherever there is more to have", () => {
  const g = compareProfiles(mine(), theirs(), data), r = rowsOf(g), t = tally(g);
  for (const id of ["level", "petLevel", "rank", "stat-monsters", "stat-attack", "slot-armour", "stone-jade", "mountLv", "bio", "passive-lead", "perm-" + perms[0].vnum, "set-Herbalist", "set-Skill Master"]) ok(r[id] && r[id].ahead === "b" && !r[id].same, id + ": " + JSON.stringify(r[id]));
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
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
