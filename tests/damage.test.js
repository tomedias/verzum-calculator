// Checks for the Damage tab (lib/damage/) and the damage data. No test library: see index.html for how to run them.
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";
import { computeChain, evoChain, bonusOf } from "../src/lib/logic.js";
import { applyShared } from "../src/store/shared.js";
import { SECTIONS, sectionOf, pctOf, plainOf, existingSteps, newSteps, allSteps, permanentItems, stoneBonus, attackMiddle, equipmentSteps, EQUIP_SLOTS, CLASSES, canWear, canWield, weaponOf, weaponSquares, WEAPON_CAT, WEAPON_AVG, STONES, TALISMANS, talismanData, talismanSet, alchemyItem, alchemySteps, stoneTopLevel, gainLabel, tileName } from "../src/lib/damage/steps.js";
import { priceOf, bill, bookPassiveLines } from "../src/lib/bills.js";
import { stepCost, rankSection, bundleRuns, equipRange, levelRange, gainIn, damageGain, TARGETS, columnsFor, statAttack, statEffects, hitRating } from "../src/lib/damage/rank.js";
import { defaultSettings, mergeSettings } from "../src/store/settings.js";
import { bonusesNow, NOW_KEYS, NOW_SOURCES, NOW_EXTRA } from "../src/lib/damage/now.js";
import { data, fresh } from "./fixture.js";

const { damage, extra } = data, { recipes } = damage, names = data.names.pt, icons = data.icons.cells;
const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-9))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// ----- the generated data
check("damage data has every part", () => {
  for (const k of ["passives", "sets", "rank", "temporary", "permanent", "equipment", "alchemy"]) ok(k in damage, k);
  ok(!("buffi" in damage) && !("guild" in damage), "Buffi love items and guild skills are left out");
});
check("passive tables have 41 levels and never fall", () => {
  for (const [key, secs] of Object.entries(damage.passives)) for (const [sec, arr] of Object.entries(secs)) {
    ok(SECTIONS.includes(sec) || ["avg", "mm", "attack", "speed"].includes(sec), sec); ok(arr.length === 41, key + " " + arr.length);
    for (let i = 1; i < 41; i++) ok(arr[i] >= arr[i - 1], key + " falls at " + i);
  }
});
check("brave warrior gives 10% Metin at P and 2% at level 1", () => {
  ok(damage.passives.brave.metins[40] === 10 && damage.passives.brave.metins[0] === 2, "values");
});
check("rank: Heroic 3%, Divine 5% monsters", () => {
  ok(damage.rank[0].gain.monsters === 3 && damage.rank[1].gain.monsters === 5, "rank");
});

// ----- steps from the systems the site already has
check("sectionOf reads the four (and mm/avg, tested below) and ignores the rest", () => {
  ok(sectionOf("Strength against monsters +3%") === "monsters", "m");
  ok(sectionOf("Strength against Metin stones") === "metins", "t");
  ok(sectionOf("Strength against bosses +5%") === "bosses", "b");
  ok(sectionOf("Strong against open-world bosses +1%") === "bosses", "open-world");
  ok(sectionOf("Strength in dungeons +5%") === "dungeons", "d");
  for (const x of ["Strength against all races +8%", "Strong against Half Humans", "Power against Razador and Nemere", "Strength against all elements", "Defense against monsters +10%"]) ok(sectionOf(x) === null, x);
});
check("pctOf", () => { near(pctOf("+3%"), 3); near(pctOf("0.5%"), 0.5); near(pctOf("Attack Value +50"), 0); });
check("pet Monster Power level 1 is 0.5% monsters, 5kk + 1 emerald", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "pet:0:1");
  near(st.gain.monsters, 0.5); ok(st.lines[0].yang === 5000000, "yang"); ok(!st.done, "done");
});
check("pet skills the tab does not count (blocking, half-humans) give no steps; the critical chance one does", () => {
  const steps = existingSteps(extra, damage, fresh()), none = extra.skills.map((sk, i) => (sectionOf(sk.bonus) ? -1 : i)).filter(i => i >= 0);
  ok(none.length > 0 && none.every(i => !steps.some(s => s.id.startsWith("pet:" + i + ":"))), "not counted: " + none.join());
  const crit = extra.skills.findIndex(sk => sectionOf(sk.bonus) === "crit");
  ok(crit >= 0 && steps.filter(s => s.chain === "pet:" + crit).length === 10 && steps.find(s => s.id === "pet:" + crit + ":3").gain.crit === 1, "critical chance: " + crit);
});
check("biologist level 30 mission: monsters +3%, movement speed ignored", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "bio:0");
  ok(JSON.stringify(st.gain) === '{"monsters":3}', JSON.stringify(st.gain));
});
check("mount skill 1 needs the mount level it unlocks at", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "mount:2:1");   // Boss Power
  ok(st.requires.includes("mount:lv:" + extra.mount.skills[2].unlock), st.requires.join());
});
check("the mount level that ends an evolution level pays the evolution", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "mount:lv:11");   // 10 -> 11 crosses evolution 1 (Lv. 10)
  ok(st.lines.some(l => l.yang === extra.mount.evo[0].yang), "evo line");
});
check("what the user has counts as done", () => {
  const s = fresh(); s.ext.skills[0][0] = 3; s.ext.bio.from = 2;
  const steps = existingSteps(extra, damage, s);
  ok(steps.find(x => x.id === "pet:0:3").done && !steps.find(x => x.id === "pet:0:4").done, "pet");
  ok(steps.find(x => x.id === "bio:1").done && !steps.find(x => x.id === "bio:2").done, "bio");
});
check("champion of the dungeons: dungeons and monsters gains per level", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "passive:champ:9");   // index 8 -> 9 (level 9 -> 10)
  near(st.gain.monsters, 1); ok(!st.gain.dungeons, "no dungeon gain at 10");
});
check("Passive Master set needs all four passives at P", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "set:1");
  for (const k of ["lead", "brave", "dragon", "champ"]) ok(st.requires.includes("passive:" + k + ":40"), k);
});
check("bookPassiveLines: brave from index 20 to 22 is 3 reads", () => {
  const s = fresh(), px = priceOf(s), brave = extra.passives4.find(p => p.key === "brave");
  const b = bill(bookPassiveLines(brave, 20, 22, extra, px), px);
  ok(b.need["Passive Skill Book (G)"] === 3, "books " + b.need["Passive Skill Book (G)"]);   // readings 1 + 2, in the Master grade (recipe pbooks[1])
});

// ----- rank and temporary buffs (no Buffi love items, no guild skills: not up to the player)
check("rank Divine adds 2% over Heroic", () => {
  const st = newSteps(damage, fresh()).find(s => s.id === "rank:1");
  near(st.gain.monsters, 2); ok(st.requires[0] === "rank:0", "req");
  ok(st.lines[0].mult === 15 && st.lines[0].yang === 50000000, "15 fruits (M)");
});
check("rank already Heroic: rank:0 done", () => {
  const s = fresh(); s.ext.rank = 1;
  const st = newSteps(damage, s);
  ok(st.find(x => x.id === "rank:0").done && !st.find(x => x.id === "rank:1").done, "done");
});
check("no full love items and no marriage gate anywhere", () => {
  const st = allSteps(extra, damage, fresh());
  ok(!st.some(x => x.id.endsWith(":full")), "full item step");
  ok(!st.some(x => x.gates.some(g => g.kind === "married")), "married gate");
});
check("no Buffi or guild steps", () => {
  ok(!allSteps(extra, damage, fresh()).some(x => x.system === "buffi" || x.system === "guild" || x.kind === "nonYang"), "found");
});
check("temporary buffs are kind temporary", () => {
  const t = newSteps(damage, fresh()).filter(s => s.system === "temp");
  ok(t.length === damage.temporary.length && t.every(s => s.kind === "temporary" && !s.done), "kind");
});
check("allSteps has unique ids and every requires exists", () => {
  const st = allSteps(extra, damage, fresh()), ids = new Set(st.map(s => s.id));
  ok(ids.size === st.length, "unique");
  for (const s of st) for (const r of s.requires) ok(ids.has(r), s.id + " needs unknown " + r);
});

// ----- ranking per section
// a made-up price list: A costs 100 a piece, B has no price
const tpx = n => (n === "Yang" ? 1 : ({ A: 100, B: 0 })[n] ?? 0);
const mk = (id, a, gain, o = {}) => ({ id, system: "x", label: "x", gain, lines: a ? [{ yang: 0, items: [["A", a]] }] : [], requires: [], gates: [], kind: "permanent", done: false, ...o });
const ids = list => list.map(e => e.step.id).join();
check("stepCost adds the lines and lists unpriced items", () => {
  near(stepCost(mk("a", 3, {}), tpx).total, 300);
  const c = stepCost(mk("b", 0, {}, { lines: [{ yang: 50, items: [["B", 2]] }] }), tpx);
  near(c.total, 50); ok(c.missing.join() === "B", c.missing.join());
});
check("cheapest per 1% comes first", () => {
  const r = rankSection([mk("y", 1.5, { monsters: 1 }), mk("x", 3, { monsters: 3 })], "monsters", tpx);
  ok(ids(r.ranked) === "x,y", ids(r.ranked)); near(r.ranked[0].perPct, 100);
});
check("a step behind an undone prerequisite is costed as a bundle", () => {
  const r = rankSection([mk("p", 10, {}), mk("s", 1, { monsters: 2 }, { requires: ["p"] })], "monsters", tpx);
  ok(r.ranked.length === 1 && r.ranked[0].bundle.map(s => s.id).join() === "s,p", "bundle"); near(r.ranked[0].perPct, 550);
});
check("a done prerequisite is not paid again", () => {
  const r = rankSection([mk("p", 10, {}, { done: true }), mk("s", 1, { monsters: 2 }, { requires: ["p"] })], "monsters", tpx);
  near(r.ranked[0].perPct, 50);
});
check("shared prerequisite counted once", () => {
  const r = rankSection([mk("p", 10, {}), mk("q", 1, {}, { requires: ["p"] }), mk("s", 1, { monsters: 1 }, { requires: ["q", "p"] })], "monsters", tpx);
  ok(r.ranked[0].bundle.map(s => s.id).join() === "s,q,p", r.ranked[0].bundle.map(s => s.id).join()); near(r.ranked[0].cost, 1200);
});
check("unpriced step is not ranked, name listed", () => {
  const r = rankSection([mk("u", 0, { monsters: 5 }, { lines: [{ yang: 0, items: [["B", 1]] }] })], "monsters", tpx);
  ok(r.ranked.length === 0 && r.missing.join() === "B", r.missing.join());
});
check("level-locked goes to later, pet level to blocked", () => {
  const r = rankSection([
    mk("l", 1, { monsters: 1 }, { gates: [{ kind: "level", need: 90, have: 50 }] }),
    mk("m", 1, { monsters: 1 }, { gates: [{ kind: "petLevel", need: 60, have: 1 }] }),
    mk("ok", 1, { monsters: 1 }, { gates: [{ kind: "level", need: 30, have: 50 }] }),
  ], "monsters", tpx);
  ok(ids(r.later) === "l" && ids(r.blocked) === "m" && ids(r.ranked) === "ok", ids(r.later) + "/" + ids(r.blocked) + "/" + ids(r.ranked));
  ok(r.blocked[0].waitsOn[0].kind === "petLevel", "waitsOn");
});
check("ties keep data order", () => {
  const r = rankSection([mk("b", 1, { monsters: 1 }), mk("a", 2, { monsters: 2 }), mk("c", 1, { monsters: 1 })], "monsters", tpx);
  ok(ids(r.ranked) === "b,a,c", ids(r.ranked));
});
check("done steps and other sections are left out", () => {
  const r = rankSection([mk("d", 1, { monsters: 1 }, { done: true }), mk("o", 1, { bosses: 1 })], "monsters", tpx);
  ok(r.ranked.length === 0, ids(r.ranked));
});
check("temporary list", () => {
  const r = rankSection([
    mk("t", 2, { bosses: 5 }, { kind: "temporary", hours: 2 }),
    mk("t0", 2, { bosses: 5 }, { kind: "temporary", hours: 0 }),
  ], "bosses", tpx);
  near(r.temporary[0].perPct, 40); near(r.temporary[0].perPctHour, 20); ok(r.temporary[1].perPctHour === null, "unknown hours");
});
check("fresh settings rank something in every section", () => {
  const s = fresh(), px = priceOf(s), steps = allSteps(extra, damage, s);
  for (const sec of SECTIONS) { const r = rankSection(steps, sec, px); ok(r.ranked.length + r.later.length + r.blocked.length > 0, sec); }
});

// ----- saved settings for what the player has
check("new ext defaults exist", () => {
  const e = fresh().ext;
  ok(e.level === 1 && e.petLevel === 1 && e.rank === 0 && !("married" in e), "plain");
  ok(!("buffi" in e) && !("guild" in e), "no Buffi or guild settings");
  ok(JSON.stringify(e.sets) === "{}", "sets");
});
check("old saved settings load with new defaults", () => {
  const m = mergeSettings(fresh(), { ext: { rod: [0, 9] } }, data);
  ok(m.ext.rank === 0 && m.ext.level === 1 && JSON.stringify(m.ext.perms) === "{}", "defaults");
});
check("bad values are dropped", () => {
  const m = mergeSettings(fresh(), { ext: { rank: 7, level: 500, petLevel: "x", sets: { Herbalist: "no" } } }, data);
  ok(m.ext.rank === 0 && m.ext.level === 1 && m.ext.petLevel === 1, "plain " + JSON.stringify([m.ext.rank, m.ext.level, m.ext.petLevel]));
  ok(!("Herbalist" in m.ext.sets), "sets");
});
check("good values kept", () => {
  const m = mergeSettings(fresh(), { ext: { rank: 2, level: 99, petLevel: 70, guild: { monsters: 5 }, buffi: { bosses: 1 }, sets: { "Skill Master": true } } }, data);
  ok(m.ext.rank === 2 && m.ext.level === 99 && m.ext.petLevel === 70 && !("married" in m.ext), "plain");
  ok(m.ext.sets["Skill Master"] === true, "nested");
  ok(!("guild" in m.ext) && !("buffi" in m.ext), "old Buffi and guild values are dropped");
});

// ----- the tab's text
check("damage text exists in both languages", () => {
  const keys = Object.keys(en).filter(k => k.startsWith("dmg.")).concat(["tab.damage"]);
  ok(keys.length > 30, "only " + keys.length + " keys");
  for (const k of keys) ok(pt[k], "pt missing " + k);
  for (const k of Object.keys(pt).filter(k => k.startsWith("dmg."))) ok(en[k], "en missing " + k);
});
check("every step label key exists", () => {
  for (const st of allSteps(extra, damage, fresh())) ok(en[st.label] && pt[st.label], st.label);
});
check("new items have Portuguese names", () => {
  for (const n of ["Fruit of life (S)", "Fruit of life (M)", "Rank Token", ...damage.temporary.map(b => b.name)]) ok(names[n], n);
});
check("biologist 'all done' survives a reload", () => {
  const last = data.extra.biology.length;
  ok(mergeSettings(fresh(), { ext: { bio: { from: last } } }, data).ext.bio.from === last, "kept");
  ok(mergeSettings(fresh(), { ext: { bio: { from: last + 5 } } }, data).ext.bio.from === last, "clamped");
});

// ----- found in the preview: duplicate names, one skill filling the list, long bundles, repeated gates
check("pet and mount skills with the same name get different labels", () => {
  const st = allSteps(extra, damage, fresh());
  const a = st.find(x => x.id === "pet:0:1"), b = st.find(x => x.id === "mount:0:1");
  ok(a.label !== b.label, a.label + " = " + b.label);
});
check("one entry per chain: the best level of a skill, not every level", () => {
  const r = rankSection([
    mk("s1", 1, { monsters: 1 }, { chain: "c" }), mk("s2", 1, { monsters: 3 }, { chain: "c", requires: ["s1"] }),
    mk("o", 5, { monsters: 1 }, { chain: "o" }),
  ], "monsters", tpx);
  ok(ids(r.ranked) === "s2,o", ids(r.ranked));
});
check("gates of one kind are merged to the highest", () => {
  const r = rankSection([
    mk("a", 1, { monsters: 1 }, { gates: [{ kind: "level", need: 30, have: 1 }] }),
    mk("b", 1, { monsters: 1 }, { requires: ["a"], chain: "x", gates: [{ kind: "level", need: 50, have: 1 }] }),
  ], "monsters", tpx);
  const e = r.later.find(x => x.step.id === "b");
  ok(e.waitsOn.length === 1 && e.waitsOn[0].need === 50, JSON.stringify(e.waitsOn));
});
check("bundleRuns joins levels of the same thing into a range", () => {
  const st = allSteps(extra, damage, fresh()), byId = id => st.find(x => x.id === id);
  const runs = bundleRuns([byId("passive:brave:3"), byId("passive:brave:2"), byId("passive:brave:1"), byId("mount:lv:2")]);
  ok(runs.length === 2, runs.length);
  ok(runs[0].from.id === "passive:brave:1" && runs[0].to.id === "passive:brave:3", runs[0].from.id + ".." + runs[0].to.id);
});

// ----- final review fixes
check("new damage items get a row on the Prices tab and keep a saved price", () => {
  ok(!data.xmats.includes("Love bracelet") && !data.xmats.includes("Necklace of love"), "full love items have no price row");
  ok(data.xmats.includes("Rank Token") && data.allm.includes("Rank Token"), "Rank Token");
  ok(mergeSettings(fresh(), { prices: { "Rank Token": 5000000 } }, data).prices["Rank Token"] === 5000000, "saved price kept");
});
check("skin limit is a double price, not a level gate", () => {
  const s = fresh(), a = existingSteps(extra, damage, s).find(x => x.id === "skin:0");
  ok(!a.gates.some(g => g.kind === "level"), "no level gate"); ok((a.lines[0].mult ?? 1) === 1, "single");
  s.ext.skins[0][1] = true;
  ok(existingSteps(extra, damage, s).find(x => x.id === "skin:0").lines[0].mult === 2, "double when the Pet tab says so");
});
check("owning a skin is its own setting, not the Pet tab's bill tick", () => {
  const s = fresh(); s.ext.skins[0][0] = true;
  ok(!existingSteps(extra, damage, s).find(x => x.id === "skin:0").done, "bill tick is not owning");
  s.ext.ownSkins[0] = true;
  ok(existingSteps(extra, damage, s).find(x => x.id === "skin:0").done, "owned");
  const m = mergeSettings(fresh(), { ext: { ownSkins: [true, "x", false] } }, data);
  ok(m.ext.ownSkins[0] === true && m.ext.ownSkins[1] === false && m.ext.ownSkins.length === extra.skins.length, JSON.stringify(m.ext.ownSkins));
});

check("every priced item has an icon", () => {
  const no = data.allm.filter(n => !icons[n]);
  ok(no.length === 0, "no icon: " + no.join(", "));
});

// ----- permanent boost items (dragon god potions, permanent dews and fish): Bronze ones are free
const perm = name => damage.permanent.find(x => x.name === name);
check("permanent items: only what each adds over its free Bronze version (or the normal dew)", () => {
  ok(JSON.stringify(perm("Dragon god attack").gain) === '{"mm":5}', JSON.stringify(perm("Dragon god attack").gain));   // magic/melee: its own stat
  ok(JSON.stringify(perm("Dragon god intelligence").gain) === '{"monsters":5}', JSON.stringify(perm("Dragon god intelligence").gain));
  // the normal dews are used anyway, so a permanent dew adds only the difference; normal fish are not, so a
  // permanent fish counts its whole bonus
  ok(perm("Cyan dew (Permanent)").gain.metins === 2 && perm("Grey dew (Permanent)").gain.bosses === 2, "dews");
  ok(perm("Monster Fish (Permanent)").gain.monsters === 8 && perm("Metin Fish (Permanent)").gain.metins === 8 && perm("Boss Fish (Permanent)").gain.bosses === 8, "fish");
  ok(!perm("Pet namer") && !perm("Mount namer"), "namers are left out");
});
check("no Bronze, ring, amulet or love items among the permanent ones", () => {
  for (const x of damage.permanent) ok(!/Bronze|ring|amulet|love|Harmony/i.test(x.name), x.name);
});
check("a permanent item is a one-off step, done when ticked", () => {
  const s = fresh(), st = () => newSteps(damage, s).find(x => x.id === "perm:Boss Fish (Permanent)");
  ok(st() && !st().done, "step");
  s.ext.perms["Boss Fish (Permanent)"] = true;
  ok(st().done, "done");
  const m = mergeSettings(fresh(), { ext: { perms: { "Boss Fish (Permanent)": true, "Metin Fish (Permanent)": "yes" } } }, data);
  ok(m.ext.perms["Boss Fish (Permanent)"] === true && !("Metin Fish (Permanent)" in m.ext.perms), JSON.stringify(m.ext.perms));
});
check("permanent items get a price row, an icon and a Portuguese name", () => {
  const d = data;
  for (const x of damage.permanent) { if (!recipes[x.name]) ok(d.xmats.includes(x.name) || d.allm.includes(x.name), "price " + x.name); ok(icons[x.name], "icon " + x.name); ok(names[x.name], "pt " + x.name); }
});

// ----- crafting recipes (from the owner's game screenshots) instead of prices for the dews and potions
const itemsOf = line => Object.fromEntries(line.items);
check("dragon god potions: 2,500 Plant Chests, 1 Gold Herb, 150kk and 50 Gaya", () => {
  for (const n of ["Dragon god attack", "Dragon god intelligence"]) {
    const r = recipes[n], it = itemsOf(r);
    ok(r.yang === 150000000 && it["Plant Chest"] === 2500 && it["Gold Herb"] === 1 && it.Gaya === 50, n + " " + JSON.stringify(r));
  }
});
check("cyan and grey dew: 30 days at 5 chests per 20 minutes, 500kk", () => {
  for (const n of ["Cyan dew (Permanent)", "Grey dew (Permanent)"]) {
    const r = recipes[n], it = itemsOf(r);
    ok(r.yang === 500000000 && it["Plant Chest"] === 30 * 24 * 3 * 5 && it["Gold Herb"] === 1 && it.Gaya === 50, n);
  }
});
check("the six other dews: 30 days at 1 chest per 20 minutes; green and purple potion 1,500 chests", () => {
  for (const c of ["Red", "Pink", "Yellow", "Green", "Blue", "White"]) ok(itemsOf(recipes[c + " dew (Permanent)"])["Plant Chest"] === 2160, c);
  for (const c of ["Green", "Purple"]) ok(itemsOf(recipes[c + " potion (Permanent)"])["Plant Chest"] === 1500, c);
});
check("steps pay the recipe, not a price for the item", () => {
  const st = allSteps(extra, damage, fresh());
  const dga = st.find(x => x.id === "perm:Dragon god attack");
  ok(itemsOf(dga.lines[0])["Plant Chest"] === 2500, JSON.stringify(dga.lines));
  const red = st.find(x => x.id === "perm:Red dew (Permanent)");
  ok(itemsOf(red.lines[0])["Plant Chest"] === 2160, "a set item pays its recipe");
  const bare = newSteps({ ...damage, recipes: {} }, fresh()).find(x => x.id === "perm:Red dew (Permanent)");
  ok(bare.lines[0].items.join() === "Red dew (Permanent),1", "without a recipe the item itself: " + JSON.stringify(bare.lines));
});
check("price rows: Plant Chest and Gold Herb in, the crafted items out", () => {
  const d = data;
  ok(d.xmats.includes("Plant Chest") && d.xmats.includes("Gold Herb"), "materials");
  for (const n of Object.keys(recipes)) ok(!d.xmats.includes(n), "crafted " + n);
  for (const n of ["Plant Chest", "Gold Herb"]) { ok(icons[n], "icon " + n); ok(names[n], "pt " + n); }
});

check("a shared price saved earlier for a crafted item does not bring its row back", () => {
  const r = applyShared(fresh(), data, [{ name: "Red dew (Permanent)", price: 12500000000 }, { name: "Plant Chest", price: 100000 }], [], [], [], []);
  ok(!r.data.xmats.includes("Red dew (Permanent)"), "row");
  ok(r.settings.prices["Plant Chest"] === 100000, "other prices still apply");
});

// ----- permanent fish: 15 days of the normal fish (10 minutes each), fishing points per fish, 500 chests, 1 tear
check("permanent fish recipes: 2,160 fish of points, 500 Plant Chests and a Sea Goddess's Tear", () => {
  const FISH = 15 * 24 * 6;
  const want = { Small: ["Vitality", "Strength", "Dexterity", "Intelligence"], Medium: ["Attack", "Monster", "Element Resistance"], Large: ["Metin", "Boss"] };
  const per = { Small: 2, Medium: 3, Large: 5 };
  for (const [size, list] of Object.entries(want)) for (const f of list) {
    const r = recipes[f + " Fish (Permanent)"], it = itemsOf(r);
    ok(it["Fishing Point (" + size + ")"] === FISH * per[size], f + " points " + JSON.stringify(r));
    ok(it["Plant Chest"] === 500 && it["Sea Goddess's Tear"] === 1 && !(r.yang > 0) && !it.Gaya, f + " rest");
  }
});
check("fishing points and the tear get price rows, icons and Portuguese names", () => {
  const d = data;
  for (const n of ["Fishing Point (Small)", "Fishing Point (Medium)", "Fishing Point (Large)", "Sea Goddess's Tear"]) {
    ok(d.xmats.includes(n), "row " + n); ok(icons[n], "icon " + n); ok(names[n], "pt " + n);
  }
  ok(!d.xmats.includes("Boss Fish (Permanent)"), "crafted fish has no row");
});

check("the grid has every permanent strike, dew, potion and fish, in game order, each with its wiki number", () => {
  const list = permanentItems(damage);
  const order = list.map(x => x.name.replace(" (Permanent)", "")).join(" | ");
  ok(order === "Dragon god attack | Dragon god intelligence | Critical strike | Red dew | Pink dew | Yellow dew | Green dew | Blue dew | White dew | Cyan dew | Grey dew | Green potion | Purple potion | Vitality Fish | Strength Fish | Dexterity Fish | Intelligence Fish | Attack Fish | Monster Fish | Element Resistance Fish | Metin Fish | Boss Fish", order);
  for (const x of list) ok(x.vnum > 0, "vnum " + x.name);
  ok(list.find(x => x.name === "Boss Fish (Permanent)").gain.bosses === 8 && !Object.keys(list.find(x => x.name === "Pink dew (Permanent)").gain).length, "gains");
  ok(list.find(x => x.name === "Critical strike").gain.crit === 5, "the strike counts what it adds over its free Bronze version");
});
check("Skill Master needs level 103", () => {
  const st = existingSteps(extra, damage, fresh()).find(x => x.id === "set:0");
  ok(st.gates.some(g => g.kind === "level" && g.need === 103), JSON.stringify(st.gates));
});
check("Herbalist is made of its item steps: done when all are owned, only the missing ones are paid", () => {
  const s = fresh(), herbalist = damage.sets.find(x => x.name === "Herbalist");
  const set = () => allSteps(extra, damage, s).find(x => x.id === "set:" + damage.sets.indexOf(herbalist));
  ok(set().lines.length === 0, "no lines of its own");
  for (const n of herbalist.items) ok(set().requires.includes("perm:" + n), "requires " + n);
  herbalist.items.slice(0, 6).forEach(n => { s.ext.perms[n] = true; });
  ok(!set().done, "not done with 6 of 8");
  const px = n => (n === "Yang" ? 1 : { "Plant Chest": 1, "Gold Herb": 1, Gaya: 1 }[n] || 0);
  const r = rankSection(allSteps(extra, damage, s), "monsters", px), e = r.ranked.find(x => x.step.id === set().id);
  ok(e && e.bundle.length === 3, "bundle: the set and the 2 missing potions " + (e && e.bundle.map(b => b.id).join()));
  herbalist.items.forEach(n => { s.ext.perms[n] = true; });
  ok(set().done, "done with all 8");
});
check("an old Herbalist or Blessing of the Sea tick marks all its items as owned", () => {
  const m = mergeSettings(fresh(), { ext: { sets: { Herbalist: true } } }, data);
  for (const n of damage.sets.find(x => x.name === "Herbalist").items) ok(m.ext.perms[n] === true, n);
});

// ----- no attack speed or critical chance setting of its own (the critical chance is one of "Your bonuses now")
check("no attack speed or critical chance settings; old ones are dropped", () => {
  const e = fresh().ext;
  ok(!("atkSpeed" in e) && !("crit" in e), "defaults");
  const m = mergeSettings(fresh(), { ext: { atkSpeed: 220, crit: 130 } }, data).ext;
  ok(!("atkSpeed" in m) && !("crit" in m), "merged");
});

// ----- normal dews: not priced, not compared; the permanent ones count only what they add over them
check("no normal dews in the temporary list, no recipe for them, no comparison", () => {
  ok(!damage.temporary.some(x => /dew/i.test(x.name)), "temporary");
  ok(!recipes["Cyan dew"] && !recipes["Grey dew"], "recipes");
  const px = n => (n === "Yang" ? 1 : { "Plant Chest": 100000, "Gold Herb": 1000000, Gaya: 18500000 }[n] || 0);
  const e = rankSection(allSteps(extra, damage, fresh()), "metins", px).ranked.find(x => x.step.id === "perm:Cyan dew (Permanent)");
  ok(e && !e.vsTemp && e.gain === 2, JSON.stringify(e && { g: e.gain, v: e.vsTemp }));
});

// ----- equipment: section bonus at every level, from the wiki tooltips
check("equipment bonuses with the filled sockets: Soul crystal earrings monsters 1+3 / 2+3 / 5+3 / 10+4", () => {
  const e = damage.equipment["Soul crystal earrings"];
  ok(Array.isArray(e) && e.length === 10, "levels " + (e && e.length));
  ok(e[0].monsters === 4 && e[3].monsters === 5 && e[6].monsters === 8 && e[9].monsters === 14, JSON.stringify([e[0], e[3], e[6], e[9]]));
});
check("equipment data only has the eight slots' items, each level a section map", () => {
  const cats = new Set(["Armour", "Helmet", "Shield", "Belts", "Earrings", "Necklace", "Bracelet", "Shoes"]);
  const byName = data.byName;
  for (const [n, lv] of Object.entries(damage.equipment)) {
    ok(byName[n] && cats.has(byName[n].cat), "slot of " + n);
    for (const g of lv) for (const k of Object.keys(g)) ok(SECTIONS.includes(k) || ["mm", "avg", "str", "int", "dex", "vit", "attack", "atkPct", "speed", "crit", "critDmg"].includes(k), n + " " + k);
  }
});

// ----- equipment upgrades: to each next level that raises a section bonus, then transmutation; costed like the Calculator
const withEarrings = lv => { const s = fresh(); s.ext.equip.earrings = { item: "Soul crystal earrings", lv }; return s; };
check("eight equipment slots, empty by default", () => {
  ok(EQUIP_SLOTS.map(x => x.slot).join() === "helmet,armour,shield,earrings,bracelet,necklace,belt,shoes", EQUIP_SLOTS.map(x => x.slot).join());
  const e = fresh().ext.equip;
  for (const x of EQUIP_SLOTS) ok(e[x.slot].item === "" && e[x.slot].lv === 0, x.slot);
  ok(equipmentSteps(data, damage, fresh()).length === 0, "no steps with nothing equipped");
});
check("earrings from +0: a step to every level that raises the bonus, none to +1 or +3", () => {
  const st = equipmentSteps(data, damage, withEarrings(0)).filter(x => x.id.startsWith("eq:earrings:0:") && !x.id.endsWith(":evo"));
  ok(st.map(x => x.labelArgs.to).join() === "2,4,5,6,7,8,9", st.map(x => x.labelArgs.to).join());
  const eq = damage.equipment["Soul crystal earrings"];
  near(st[0].gain.monsters, eq[2].monsters - eq[0].monsters); ok(st[0].labelArgs.from === 0 && st[1].requires[0] === st[0].id, "chain");
});
check("from +2 the first step is to +4", () => {
  const st = equipmentSteps(data, damage, withEarrings(2));
  ok(st[0].id === "eq:earrings:0:4" && st[0].requires.length === 0 && st[0].labelArgs.from === 2, st[0].id);
});
check("an equipment step costs the Calculator's average for that range", () => {
  const d = { ...data, pity: {} }, s = withEarrings(4), st = equipmentSteps(d, damage, s).find(x => x.id === "eq:earrings:0:5");
  const it = d.byName["Soul crystal earrings"];
  const cfg = { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own, bonus: bonusOf(s.boost) };
  const want = computeChain([it], d.allm, cfg, { item: it.n, frm: 4, to: 5, evo: 0 }, () => ({ picks: {}, pity: {} })).totals.avg.total;
  near(stepCost(st, priceOf(s)).total, want, Math.max(1, want * 1e-9));
});
check("a chain whose top level adds nothing still gets a step to the top before its transmutation", () => {
  const d = data;
  // find an item with a next item whose last level gives nothing more than the one before
  const it = d.items.find(x => x.evo && damage.equipment[x.n] && JSON.stringify(damage.equipment[x.n][x.mx]) === JSON.stringify(damage.equipment[x.n][x.mx - 1]) && EQUIP_SLOTS.some(sl => sl.cat === x.cat));
  if (!it) return;   // none in the data today
  const slot = EQUIP_SLOTS.find(sl => sl.cat === it.cat).slot, s = fresh(); s.ext.equip[slot] = { item: it.n, lv: 0 };
  const st = equipmentSteps(d, damage, s), top = st.find(x => x.id === "eq:" + slot + ":0:" + it.mx);
  ok(top && st.find(x => x.id === "eq:" + slot + ":0:evo").requires[0] === top.id, it.n);
});
check("an equipment bundle splits into one run per item and the transmutation on its own", () => {
  const st = equipmentSteps(data, damage, withEarrings(0)), by = id => st.find(x => x.id === id);
  const ids = st.filter(x => x.id.startsWith("eq:earrings:0:")).map(x => x.id).concat([st.find(x => x.id.startsWith("eq:earrings:1:")).id]);
  const runs = bundleRuns(ids.map(by).reverse());
  ok(runs.length === 3, "runs " + runs.length);
  const ear = runs.find(r => r.from.labelArgs.name === "Soul crystal earrings" && !r.from.labelArgs.next);
  ok(ear && ear.from.labelArgs.from === 0 && ear.to.labelArgs.to === 9, JSON.stringify(ear && [ear.from.id, ear.to.id]));
});
check("transmutation into the next item follows the +9 step", () => {
  const d = data, it = d.byName["Soul crystal earrings"], chain = evoChain(it, d.byName);
  const st = equipmentSteps(d, damage, withEarrings(4));
  if (chain.length < 2) { ok(!st.some(x => x.id.endsWith(":evo")), "no transmutation"); return; }
  const tr = st.find(x => x.id === "eq:earrings:0:evo");
  ok(tr && tr.requires[0] === "eq:earrings:0:9" && tr.labelArgs.next === chain[1].n, JSON.stringify(tr && tr.requires));
});
check("saved equipment is checked: unknown or wrong-slot items and bad levels are dropped", () => {
  const m = mergeSettings(fresh(), { ext: { equip: { earrings: { item: "Soul crystal earrings", lv: 7 }, helmet: { item: "Soul crystal earrings", lv: 2 }, shoes: { item: "Nope", lv: 1 }, belt: { item: "Linen belt", lv: 99 } } } }, data).ext.equip;
  ok(m.earrings.item === "Soul crystal earrings" && m.earrings.lv === 7, "kept");
  ok(m.helmet.item === "" && m.shoes.item === "", "dropped");
  ok(m.belt.item === "Linen belt" && m.belt.lv === 0, "bad level reset");
});
check("who can wear what comes from the wiki: earrings for every class, an armour for one", () => {
  ok(JSON.stringify(damage.equipClasses["Soul crystal earrings"]) === "[true,true,true,true]", JSON.stringify(damage.equipClasses["Soul crystal earrings"]));
  const ninjaArmour = data.items.find(it => it.cat === "Armour" && it.cls === "Ninja");
  ok(JSON.stringify(damage.equipClasses[ninjaArmour.n]) === "[false,true,false,false]", ninjaArmour.n + " " + JSON.stringify(damage.equipClasses[ninjaArmour.n]));
});
check("canWear follows the class; no class chosen allows everything", () => {
  ok(CLASSES.join() === "Warrior,Ninja,Sura,Shaman", CLASSES.join());
  const ninjaArmour = data.items.find(it => it.cat === "Armour" && it.cls === "Ninja").n;
  ok(canWear(damage, ninjaArmour, 1) && !canWear(damage, ninjaArmour, 0), "armour");
  ok(canWear(damage, ninjaArmour, -1) && canWear(damage, "Soul crystal earrings", 3), "any");
});
check("the class is saved and checked", () => {
  ok(fresh().ext.cls === -1, "default none");
  ok(mergeSettings(fresh(), { ext: { cls: 2 } }, data).ext.cls === 2, "kept");
  ok(mergeSettings(fresh(), { ext: { cls: 9 } }, data).ext.cls === -1, "bad");
});

check("an equipment entry is titled by its whole range: necklace +3 → +9, not +8 → +9", () => {
  const s = fresh(); s.ext.equip.necklace = { item: "Soul crystal necklace", lv: 3 };
  const st = equipmentSteps(data, damage, s), by = id => st.find(x => x.id === id);
  const target = st.filter(x => x.id.startsWith("eq:necklace:0:") && !x.id.endsWith(":evo")).pop();
  const bundle = [target]; for (let x = target; x.requires[0]; ) { x = by(x.requires[0]); bundle.push(x); }
  const r = equipRange({ step: target, bundle });
  ok(r && !r.transmute && r.name === "Soul crystal necklace" && r.from === 3 && r.to === target.labelArgs.to, JSON.stringify(r));
  ok(r.rest.length === 0, "nothing else to list");
});
check("a bundle with a transmutation is titled by it: Heaven's tear earrings into Soul crystal earrings", () => {
  const s = fresh(); s.ext.equip.earrings = { item: "Heaven's tear earrings", lv: 9 };
  const st = equipmentSteps(data, damage, s), by = id => st.find(x => x.id === id);
  const tr = st.find(x => x.id === "eq:earrings:0:evo"), nxt = st.find(x => x.requires[0] === tr.id);
  const r = equipRange({ step: nxt, bundle: [nxt, tr] });
  // the new item's level goes in the title ("… into Soul crystal earrings +2"), so nothing is left to list
  ok(r && r.transmute === tr && r.to === nxt.labelArgs.to && r.rest.length === 0, JSON.stringify(r && { t: r.transmute && r.transmute.id, to: r.to, rest: r.rest.map(x => x.id) }));
});

check("with two transmutations the title is the last one: where you end up", () => {
  const s = fresh(); s.ext.equip.earrings = { item: "Heaven's tear earrings", lv: 9 };
  const st = equipmentSteps(data, damage, s);
  const trs = st.filter(x => x.id.endsWith(":evo"));
  if (trs.length < 2) return;
  const r = equipRange({ step: st[st.length - 1], bundle: st.slice().reverse() });
  ok(r.transmute === trs[trs.length - 1], r.transmute.id);
});

check("a skill line runs from the player's level: Brave warrior M4 → G1, not M5 → M10", () => {
  const s = fresh(); s.ext.brave = [23, 23];   // index 23 = M4
  const st = existingSteps(extra, damage, s), by = id => st.find(x => x.id === id);
  const target = by("passive:brave:30");   // G1
  const bundle = []; for (let x = target; x && !x.done; x = by(x.requires[0])) bundle.push(x);
  const r = levelRange({ step: target, bundle });
  ok(r && r.from === 23 && r.to === 30 && r.rest.length === 0, JSON.stringify(r && { f: r.from, t: r.to, rest: r.rest.length }));
});
check("a pet skill line runs from the current level too; one-step lines and other systems have no range", () => {
  const s = fresh(); s.ext.skills[0] = [2, 2];
  const st = existingSteps(extra, damage, s), by = id => st.find(x => x.id === id);
  const r = levelRange({ step: by("pet:0:5"), bundle: [by("pet:0:5"), by("pet:0:4"), by("pet:0:3")] });
  ok(r && r.from === 2 && r.to === 5, JSON.stringify(r));
  ok(levelRange({ step: by("pet:0:3"), bundle: [by("pet:0:3")] }) === null, "single step");
  ok(levelRange({ step: by("bio:2"), bundle: [by("bio:2"), by("bio:1")] }) === null, "biologist keeps its own wording");
});

// ----- a spending limit: what costs more is set aside; the best affordable step of each chain shows instead
check("with a budget, too-expensive entries go to 'over' and a cheaper step of the same chain takes their place", () => {
  const steps = [
    mk("a1", 1, { monsters: 1 }, { chain: "a" }),                          // 100 for 1%
    mk("a2", 3, { monsters: 4 }, { chain: "a", requires: ["a1"] }),          // bundle 400 for 5% = 80 per 1% (best)
    mk("b", 2, { monsters: 1 }, { chain: "b" }),                            // 200 for 1%
  ];
  const all = rankSection(steps, "monsters", tpx);
  ok(ids(all.ranked) === "a2,b", ids(all.ranked));
  const r = rankSection(steps, "monsters", tpx, 250);
  ok(ids(r.ranked) === "a1,b", "ranked " + ids(r.ranked));
  ok(ids(r.over) === "a2", "over " + ids(r.over));
  ok(rankSection(steps, "monsters", tpx, 0).over.length === 0, "no budget, nothing over");
});

check("no Dragon God Elixirs: they cannot be bought", () => {
  ok(!damage.temporary.some(x => /Dragon God Elixir/i.test(x.name)), "data");
  ok(!data.xmats.some(n => /Dragon God Elixir/i.test(n)), "price rows");
  ok(!allSteps(extra, damage, fresh()).some(x => /Dragon God Elixir/i.test(x.labelArgs.name || "")), "steps");
});

check("an old shared price for an elixir does not bring its row back", () => {
  const r = applyShared(fresh(), data, [{ name: "Dragon God Elixir (5% Strength against Bosses)", price: 1000000 }, { name: "Plant Chest", price: 100000 }], [], [], [], []);
  ok(!r.data.xmats.some(n => /Dragon God Elixir/.test(n)), "row");
  ok(r.settings.prices["Plant Chest"] === 100000, "other prices still apply");
});

// ----- alchemy: each stone at the top level of its class and clarity, all bonuses; bought at market price
check("alchemy data: jade dungeons, sapphire Metins, garnet bosses: 3 / 4 / 5 / 6 / 8 / 10", () => {
  for (const [st, sec] of [["jade", "dungeons"], ["sapphire", "metins"], ["garnet", "bosses"]]) ok(JSON.stringify(damage.alchemy[st][sec]) === "[3,4,5,6,8,10]", st + " " + JSON.stringify(damage.alchemy[st]));
  ok(STONES.map(x => x.key).join() === "diamond,ruby,jade,sapphire,garnet,onyx", STONES.map(x => x.key).join());
});
check("stone names by grade: 1 legendary matt … 6 mythic excellent", () => {
  ok(alchemyItem("jade", 1) === "Legendary dragon jade (matt)", alchemyItem("jade", 1));
  ok(alchemyItem("garnet", 6) === "Mythic dragon garnet (excellent)", alchemyItem("garnet", 6));
  ok(STONES.find(x => x.key === "jade").vnum(6) === 135400 && STONES.find(x => x.key === "jade").vnum(1) === 134000, "vnums");
});
check("only flawless, brilliant and excellent stones get a price row; each with an icon and a Portuguese name", () => {
  const d = data;
  for (const st of STONES) for (let g = 1; g <= 6; g++) {
    const n = alchemyItem(st.key, g);
    ok(d.xmats.includes(n) === (g >= 4), (g >= 4 ? "row " : "no row ") + n);
    ok(icons[n], "icon " + n); ok(names[n], "pt " + n);
  }
});
const alc = o => { const s = fresh(); Object.assign(s.ext.alchemy, o); return s; };
check("buying a better stone: jade mythic matt → excellent adds 10 - 4 = 6% dungeons, priced as the stone", () => {
  const st = alchemySteps(damage, alc({ jade: 2 })), a = st.find(x => x.id === "alch:jade:6");
  ok(a && a.gain.dungeons === 6 && a.requires.length === 0, JSON.stringify(a && a.gain));
  ok(a.lines[0].items[0][0] === "Mythic dragon jade (excellent)" && a.lines[0].items[0][1] === 1, JSON.stringify(a.lines));
  ok(!st.some(x => /^alch:jade:[123]$/.test(x.id)), "nothing below flawless is bought");
  ok(st.some(x => x.id === "alch:jade:4") && st.some(x => x.id === "alch:jade:5"), "flawless and brilliant are");
});
check("set bonus: all six mythic adds 20% rounded down to each bonus, buying a mythic flawless for those below mythic", () => {
  const s = alc({ diamond: 1, ruby: 2, jade: 6, sapphire: 6, garnet: 6, onyx: 2 });
  const set = alchemySteps(damage, s).find(x => x.id === "alch:set");
  // the percentages (the stones' stat points, attack value and the like gain their 20% too)
  ok(set && ["dungeons", "metins", "bosses"].every(k => set.gain[k] === 2) && !set.gain.monsters && !set.gain.avg && !set.gain.mm, JSON.stringify(set && set.gain));
  ok(set.requires.join() === "alch:diamond:4", set.requires.join());
});
check("with the set active a stone upgrade counts the 20% too", () => {
  const st = alchemySteps(damage, alc({ diamond: 2, ruby: 2, jade: 5, sapphire: 2, garnet: 2, onyx: 2 }));
  ok(!st.some(x => x.id === "alch:set"), "set already active");
  ok(st.find(x => x.id === "alch:jade:6").gain.dungeons === (10 + 2) - (8 + 1), JSON.stringify(st.find(x => x.id === "alch:jade:6").gain));
});
check("alchemy is saved and checked", () => {
  const e = fresh().ext.alchemy;
  ok(STONES.every(x => e[x.key] === 0), "defaults");
  const m = mergeSettings(fresh(), { ext: { alchemy: { jade: 6, ruby: 9, onyx: "x" } } }, data).ext.alchemy;
  ok(m.jade === 6 && m.ruby === 0 && m.onyx === 0, JSON.stringify(m));
});

check("a stone's top level by clarity: +4 up to flawless, +5 brilliant, +6 excellent", () => {
  ok([1, 2, 3, 4, 5, 6].map(stoneTopLevel).join() === "4,4,4,4,5,6", [1, 2, 3, 4, 5, 6].map(stoneTopLevel).join());
});

// ----- each section counts only its own bonus: monster strength stays in the Monsters section (the user's choice)
check("a monster-strength step counts only in the Monsters section", () => {
  const steps = [mk("m", 1, { monsters: 2 }), mk("b", 1, { monsters: 1, bosses: 1 })];
  const boss = rankSection(steps, "bosses", tpx), metin = rankSection(steps, "metins", tpx), dun = rankSection(steps, "dungeons", tpx);
  ok(!boss.ranked.some(e => e.step.id === "m"), "no monster step in bosses");
  ok(boss.ranked.find(e => e.step.id === "b").gain === 1, "only the boss part counts");
  ok(metin.ranked.length === 0 && dun.ranked.length === 0, "metins " + metin.ranked.length + ", dungeons " + dun.ranked.length);
  ok(rankSection(steps, "monsters", tpx).ranked.find(e => e.step.id === "m").gain === 2, "monsters section");
});

// ----- the next item in a chain needs its wear level: at level 85 an Embersoul necklace (level 95) waits
check("transmuting into an item above your level waits for that level, with everything after it", () => {
  const d = data, s = fresh(); s.ext.level = 85; s.ext.equip.necklace = { item: "Soul crystal necklace", lv: 9 };
  const st = equipmentSteps(d, damage, s), tr = st.find(x => x.id === "eq:necklace:0:evo");
  ok(tr && tr.gates.some(g => g.kind === "level" && g.need === 95 && g.have === 85), JSON.stringify(tr && tr.gates));
  const r = rankSection(st, "bosses", priceOf(s));
  ok(!r.ranked.concat(r.over).some(e => e.step.id.startsWith("eq:necklace")), "not suggested now");
  ok(r.later.some(e => e.step.id.startsWith("eq:necklace")), "shown as later");
  s.ext.level = 95;
  ok(!equipmentSteps(d, damage, s).find(x => x.id === "eq:necklace:0:evo").gates.length, "no gate at 95");
});

// ----- an item whose chain never gives damage (a dead end) gets the slot's damage chain as a switch
check("a Black round shield +9 gets a switch to the Soul crystal shield chain", () => {
  const d = data, s = fresh(); s.ext.level = 85; s.ext.equip.shield = { item: "Black round shield", lv: 9 };
  const st = equipmentSteps(d, damage, s), sw = st.filter(x => x.chain === "eqsw:shield");
  ok(sw.length > 0, "switch steps " + sw.length);
  const first = sw[0], entry = d.byName[first.labelArgs.name];
  ok(entry.evo === "Soul crystal shield" && first.labelArgs.from === 0 && first.labelArgs.to === entry.mx && first.requires.length === 0, JSON.stringify(first.labelArgs));
  const tr = sw.find(x => x.labelArgs.next === "Soul crystal shield");
  ok(tr && tr.requires[0] === first.id, "transmute after the +9");
  ok(sw.every(x => x.replaces === "Black round shield"), "replaces");
  ok(sw.find(x => x.labelArgs.next === "Embersoul shield").gates.some(g => g.need === 95), "Embersoul waits for 95");
  const r = rankSection(st, "monsters", priceOf(s));
  ok(r.ranked.concat(r.over, r.missing.length ? [] : []).some(e => e.step.chain === "eqsw:shield") || r.missing.length > 0, "suggested (or waiting on prices)");
});
check("no switch when the item already leads to the damage chain, nor for an empty slot", () => {
  const d = data, s = fresh(); s.ext.level = 85;
  s.ext.equip.shield = { item: "Tiger shield", lv: 3 };
  ok(!equipmentSteps(d, damage, s).some(x => x.chain === "eqsw:shield"), "Tiger shield transmutes into Soul crystal");
  s.ext.equip.shield = { item: "Soul crystal shield", lv: 0 };
  ok(!equipmentSteps(d, damage, s).some(x => x.chain === "eqsw:shield"), "already on it");
  ok(equipmentSteps(d, damage, fresh()).length === 0, "empty");
});
check("the switch only counts gain once the new item beats what you wear", () => {
  const d = data, s = fresh(); s.ext.level = 85; s.ext.equip.necklace = { item: "Golden necklace", lv: 9 };
  const sw = equipmentSteps(d, damage, s).filter(x => x.chain === "eqsw:necklace");
  ok(sw.length && sw[0].labelArgs.name === "Heaven's tear necklace", sw[0] && sw[0].labelArgs.name);
  ok(!(sw[0].gain.monsters > 0), "upgrading Heaven's tear adds nothing yet");
  const into = sw.find(x => x.labelArgs.next === "Soul crystal necklace");
  near(into.gain.monsters, damage.equipment["Soul crystal necklace"][0].monsters);
});

// ----- average damage and magic/melee attack: stats of their own that help against every target
check("magic/melee attack and average damage are stats of their own; all races still never counts", () => {
  ok(sectionOf("Magic/melee attack +3%") === "mm" && sectionOf("Average damage +2%") === "avg", sectionOf("Magic/melee attack +3%") + " " + sectionOf("Average damage +2%"));
  ok(sectionOf("Strong against all races +10%") === null, "all races");
});
check("Dragon God's Warrior gives average damage; the Mini executioner skin gives magic/melee", () => {
  ok(damage.passives.dragon.avg.length === 41 && damage.passives.dragon.avg[40] >= 4, JSON.stringify(damage.passives.dragon));
  const st = allSteps(extra, damage, fresh());
  ok(st.some(x => x.id.startsWith("passive:dragon:") && x.gain.avg > 0), "dragon passive avg");
  const skin = st.find(x => x.system === "skin" && x.labelArgs.name === "Mini executioner");
  ok(skin && skin.gain.mm === 3, JSON.stringify(skin && skin.gain));
});
check("in bonus % view average damage and magic/melee count in every section", () => {
  const step = mk("x", 1, { metins: 2, avg: 1, mm: 3 });
  ok(gainIn(step, "metins") === 6 && gainIn(step, "bosses") === 4 && gainIn(step, "monsters") === 4, "gainIn");
});
check("damage gain: each bonus multiplies, so adding to a smaller bonus gains more", () => {
  const stats = { monsters: 161, metins: 60 };
  near(damageGain(stats, { metins: 10 }, "metins"), 10 / 160 * 100);
  near(damageGain(stats, { monsters: 10 }, "metins"), 10 / 261 * 100);
  near(damageGain({ bosses: 50, dungeons: 17 }, { dungeons: 10 }, "bosses"), 10 / 117 * 100);
  near(damageGain({ avg: 66 }, { avg: 4 }, "monsters"), 4 / 166 * 100);
  ok(damageGain(stats, { metins: 10 }, "bosses") === 0 && damageGain(stats, { bosses: 10 }, "metins") === 0, "a bonus off the target adds nothing");
  ok(TARGETS.bosses.includes("dungeons") && TARGETS.dungeons.includes("dungeons") && !TARGETS.metins.includes("dungeons"), "bosses and dungeons are inside dungeons, Metins outside");
});
check("sorting by damage: monster strength counts on Metins, and the order follows the real damage", () => {
  const steps = [mk("a", 1, { metins: 10 }), mk("b", 1, { monsters: 10 })];
  const bonus = rankSection(steps, "metins", tpx, 0, { by: "bonus", stats: { monsters: 0, metins: 300 } });
  ok(bonus.ranked.map(e => e.step.id).join() === "a", "bonus view: only Metin strength " + bonus.ranked.map(e => e.step.id).join());
  const dmg = rankSection(steps, "metins", tpx, 0, { by: "damage", stats: { monsters: 0, metins: 300 } });
  ok(dmg.ranked.map(e => e.step.id).join() === "b,a", "damage view: monsters first here " + dmg.ranked.map(e => e.step.id).join());
  near(dmg.ranked[0].perPct, 100 / 10);
});
check("every entry carries its damage gain on Metins outside and bosses inside dungeons", () => {
  const r = rankSection([mk("a", 1, { metins: 10, avg: 2 })], "metins", tpx, 0, { stats: { metins: 60, avg: 0 } });
  near(r.ranked[0].dmg.metins, ((1.70 * 1.02) / 1.60 - 1) * 100);
  near(r.ranked[0].dmg.bosses, 2);
});
check("stats and the sort choice are saved and checked", () => {
  const d = defaultSettings(data);
  ok(JSON.stringify(d.ext.stats) === JSON.stringify({ monsters: 0, metins: 0, bosses: 0, dungeons: 0, avg: 0, mm: 0, crit: 0, critDmg: 0, atkMin: 0, atkMax: 0, attack: 0, str: 0, int: 0, dex: 0, vit: 0 }) && d.ext.sortBy === "bonus", JSON.stringify(d.ext.stats) + d.ext.sortBy);
  const m = mergeSettings(d, { ext: { stats: { monsters: 161, metins: "x", avg: -5, junk: 3 }, sortBy: "damage" } }, data).ext;
  ok(m.stats.monsters === 161 && m.stats.metins === 0 && m.stats.avg === -5 && !("junk" in m.stats) && m.sortBy === "damage", JSON.stringify(m.stats) + m.sortBy);
  ok(mergeSettings(d, { ext: { sortBy: "fast" } }, data).ext.sortBy === "bonus", "bad sort");
});
check("sorting by damage gives two columns, Metins and bosses; sorting by bonus % gives the four sections", () => {
  ok(columnsFor("bonus").join() === "monsters,metins,bosses,dungeons" && columnsFor("bonus").join() === SECTIONS.join(), "bonus %: " + columnsFor("bonus").join());
  ok(columnsFor("damage").join() === "metins,bosses", "damage: " + columnsFor("damage").join());
  ok(columnsFor(undefined).join() === SECTIONS.join(), "nothing saved: the four sections");
  for (const c of columnsFor("damage")) ok(TARGETS[c], "a damage column is a target: " + c);
  // a damage column ranks as the section of the same name does: same steps, same order, same numbers
  const steps = [mk("a", 1, { metins: 10 }), mk("b", 1, { monsters: 10 }), mk("c", 3, { bosses: 5, dungeons: 5 })];
  const got = Object.fromEntries(columnsFor("damage").map(c => [c, rankSection(steps, c, tpx, 0, { by: "damage", stats: { metins: 300 } }).ranked.map(e => e.step.id).join()]));
  ok(got.metins === "b,a" && got.bosses === "b,c", JSON.stringify(got));
});
check("the damage columns have their own titles and texts in both languages; the sections keep theirs", () => {
  ok(en["dmg.col.metins"] === "Metins" && en["dmg.col.bosses"] === "Bosses", en["dmg.col.metins"] + ", " + en["dmg.col.bosses"]);
  ok(en["dmg.sec.metins"] === "Metin stones", "bonus % keeps Metin stones");
  for (const [lang, tx] of [["en", en], ["pt", pt]]) {
    for (const sec of columnsFor("bonus")) ok(tx["dmg.sec." + sec], lang + " dmg.sec." + sec);
    for (const c of columnsFor("damage")) for (const k of ["dmg.col.", "dmg.target.", "dmg.other.", "dmg.otherNone."]) ok(tx[k + c], lang + " " + k + c);
    for (const sec of SECTIONS.filter(x => !columnsFor("damage").includes(x))) ok(!("dmg.target." + sec in tx) && !("dmg.col." + sec in tx), lang + " has a text for a column that is not shown: " + sec);
  }
});
check("sorted by bonus % a step says no damage: the damage line's text is gone from both languages", () => {
  for (const [lang, tx] of [["en", en], ["pt", pt]]) {
    ok(!("dmg.dmgLine" in tx), lang + " still has dmg.dmgLine");
    // the only damage texts left are the damage columns' own
    const left = Object.keys(tx).filter(k => /^dmg\.(other|otherNone|target|col)\./.test(k)).map(k => k.split(".").pop());
    ok(left.every(c => columnsFor("damage").includes(c)), lang + ": " + left.join());
  }
});

// ----- a chain's next level that is still the best thing to do joins the entry (M3 → M8, not M3 → M5 then M5 → M8)
check("consecutive best steps of one chain are joined into one entry, up to where something else wins", () => {
  const steps = [
    mk("p1", 1, { monsters: 1 }, { chain: "p" }),
    mk("p2", 1.1, { monsters: 1 }, { chain: "p", requires: ["p1"] }),
    mk("p3", 3, { monsters: 1 }, { chain: "p", requires: ["p2"] }),
    mk("q", 2, { monsters: 1 }, { chain: "q" }),
  ];
  const r = rankSection(steps, "monsters", tpx);
  ok(r.ranked.map(e => e.step.id).join() === "p2,q", r.ranked.map(e => e.step.id).join());
  near(r.ranked[0].cost, 210); near(r.ranked[0].gain, 2);
  // once p1 and p2 are done, q comes before p3
  steps[0].done = steps[1].done = true;
  ok(rankSection(steps, "monsters", tpx).ranked.map(e => e.step.id).join() === "q,p3", "after");
});

// ----- stat points (STR, INT, DEX, VIT): they turn into attack value and hit rating, then into damage
check("stat points are read as their own: Strength +12 is not Strength against monsters", () => {
  ok(sectionOf("Strength +12") === "str" && sectionOf("Intelligence +5") === "int" && sectionOf("Dexterity +3") === "dex" && sectionOf("Vitality +4") === "vit", "stats");
  ok(sectionOf("Strength against monsters +3%") === "monsters", "still a bonus");
  ok(perm("Strength Fish (Permanent)").gain.str === 12 && perm("Dexterity Fish (Permanent)").gain.dex === 12, JSON.stringify(perm("Strength Fish (Permanent)")));
});
check("attack from stats by class: Warrior/Sura STR 2, Ninja STR 4/3 + DEX 2/3, Shaman STR 4/3 + INT 2/3", () => {
  near(statAttack({ str: 10 }, { cls: 0 }), 20); near(statAttack({ str: 10 }, { cls: 2 }), 20);
  near(statAttack({ str: 3, dex: 3 }, { cls: 1 }), 6); near(statAttack({ str: 3, int: 3 }, { cls: 3 }), 6);
  ok(statAttack({ int: 10, vit: 10 }, { cls: 0 }) === 0, "INT and VIT add no attack to a Warrior");
});
check("each class and skill group adds its buffs at P (Verzum's skill calculator)", () => {
  const e = (g, cls, group) => statEffects(g, { cls, group });
  let x = e({ str: 10 }, 0, 0); near(x.attack, 20 + 17.5); ok(!x.monsters, "Body warrior: Aura of the Sword");
  x = e({ str: 10 }, 0, 1); near(x.attack, 20 + 28.8); near(x.monsters, 1);   // Mental: Strong Body
  x = e({ int: 10 }, 2, 0); near(x.attack, 17.5);                              // Weapon Sura: Enchanted Blade
  x = e({ int: 10 }, 2, 1); near(x.attack, 13.2); near(x.monsters, 0.8);       // Black magic: Dark Protection
  x = e({ str: 3, dex: 3 }, 1, 0); near(x.attack, 6); ok(!x.monsters, "Dagger ninja: no buff");
  x = e({ dex: 10 }, 1, 1); near(x.attack, 20 / 3); near(x.monsters, 0.75);   // Archer: Feather Walk
  x = e({ int: 10 }, 3, 0); near(x.attack, 20 / 3); near(x.monsters, 0.75);   // Dragon: Reflect
  x = e({ int: 10 }, 3, 1); near(x.attack, 20 / 3 + 5.8); near(x.monsters, 0.75); near(x.mm, 0.3);   // Healing
});
check("monster strength from a buff multiplies like any other, even with no attack typed", () => {
  near(damageGain({ monsters: 100 }, { int: 10 }, "metins", { level: 91, cls: 2, group: 1 }), 0.8 / 200 * 100);
});
check("hit rating grows with DEX until its cap (4 × DEX + 2 × level = 540)", () => {
  near(hitRating(0, 91), (182 / 6 + 210) / 300);
  near(hitRating(100, 91), 1); near(hitRating(200, 91), 1);
});
check("damage from stats: extra attack over your attack, times the hit rating change", () => {
  const who = { level: 91, cls: 0 };
  near(damageGain({ attack: 2000, dex: 200 }, { str: 10 }, "metins", who), 37.5 / 2000 * 100);   // Body warrior: 2 + Aura's 1.75 per STR
  near(damageGain({ attack: 2000, dex: 0 }, { dex: 10 }, "bosses", who), ((40 + 182) / 6 + 210) / ((182 / 6) + 210) * 100 - 100);
  ok(damageGain({ attack: 2000, dex: 100 }, { dex: 10 }, "metins", who) === 0, "over the DEX cap: nothing");
  ok(damageGain({ attack: 0 }, { str: 10 }, "metins", who) === 0, "no attack typed: stats count nothing");
  ok(damageGain({ attack: 2000 }, { vit: 50 }, "metins", who) === 0, "VIT: nothing");
});
// ----- a plain attack value (Leadership): the damage row lists it per level like any other passive bonus
const LEAD = [14, 15, 17, 18, 20, 22, 24, 25, 27, 29, 31, 33, 35, 37, 39, 41, 44, 46, 48, 51, 53, 55, 57, 59, 61, 63, 66, 68, 71, 73, 82, 85, 87, 90, 93, 96, 100, 103, 107, 111, 120];
// the database lists the passives' attack values by now: the checks make their own row with Leadership's, and
// one where no passive gives attack or attack speed
const sectionsOnly = p => Object.fromEntries(Object.entries(p).filter(([k]) => k !== "attack" && k !== "speed"));
const unled = { ...damage, passives: Object.fromEntries(Object.entries(damage.passives).map(([k, p]) => [k, sectionsOnly(p)])) };
const led = { ...unled, passives: { ...unled.passives, lead: { attack: LEAD } } };
check("an attack value counts over your attack, alone or with the attack stat points give", () => {
  const who = { level: 91, cls: 0 };
  near(damageGain({ attack: 2000 }, { attack: 20 }, "metins", who), 1);
  near(damageGain({ attack: 2000 }, { attack: 20 }, "bosses", who), 1);
  near(damageGain({ attack: 2000, dex: 200 }, { attack: 20, str: 10 }, "metins", who), 57.5 / 2000 * 100);   // 20 + the 37.5 of 10 STR
  near(damageGain({ attack: 2000, metins: 50 }, { attack: 20, metins: 15 }, "metins", who), (165 / 150 * 1.01 - 1) * 100);
  ok(damageGain({ attack: 0 }, { attack: 20 }, "metins", who) === 0 && damageGain({}, { attack: 20 }, "metins", who) === 0, "no attack typed: nothing");
  ok(damageGain({ attack: 2000 }, { attack: "x" }, "metins", who) === 0, "not a number");
  ok(gainIn({ gain: { attack: 20 } }, "metins") === 0, "it is no percentage of a section");
});
check("Leadership: each level adds its attack value, ranked in the damage view only", () => {
  const s = fresh(), lead = extra.passives4.find(p => p.key === "lead");
  ok(lead && LEAD.length === 41, "the fixture has Leadership");
  const st = existingSteps(extra, led, s).filter(x => x.chain === "passive:lead");
  ok(st.length === 40 && st.every((x, i) => (x.gain.attack || 0) === LEAD[i + 1] - LEAD[i] && Object.keys(x.gain).every(k => k === "attack")), JSON.stringify(st.map(x => x.gain)));
  near(st.reduce((t, x) => t + (x.gain.attack || 0), 0), LEAD[40] - LEAD[0]);
  ok(existingSteps(extra, unled, s).filter(x => x.chain === "passive:lead").every(x => Object.keys(x.gain).length === 0), "nothing while the data lists none");
  // one made-up price for everything, so that no step is left out for a missing one
  const px = n => (n === "Yang" ? 1 : 1000), opts = by => ({ by, stats: { attack: 2000 }, who: { level: 91, cls: 0 } });
  const all = existingSteps(extra, led, s), mine = r => r.ranked.concat(r.over, r.blocked, r.later).filter(e => e.step.chain === "passive:lead");
  ok(mine(rankSection(all, "metins", px, 0, opts("bonus"))).length === 0, "bonus view: Leadership adds to no section");
  const e = mine(rankSection(all, "metins", px, 0, opts("damage")));
  ok(e.length === 1 && e[0].gain > 0 && e[0].cost > 0, "damage view: " + e.length);
  const to = e[0].step.labelArgs.lv, want = (LEAD[to] - LEAD[0]) / 2000 * 100;
  near(e[0].gain, want, 1e-9, "the whole climb from level 1"); near(e[0].dmg.bosses, want, 1e-9, "the same on bosses");
  ok(mine(rankSection(all, "metins", px, 0, { ...opts("damage"), stats: {} })).length === 0, "no attack typed: not ranked");
  s.ext.lead = [40, 40];
  ok(mine(rankSection(existingSteps(extra, led, s), "metins", px, 0, opts("damage"))).length === 0, "at P: nothing left");
});
check("a biologist mission that gives an attack value is a step of its own in the damage view", () => {
  ok(sectionOf("Attack Value +50") === "attack" && sectionOf("Attack value 60") === "attack", "a plain attack value");
  ok(sectionOf("Attack value (PvM) +24") === "attack" && sectionOf("Attack Value +10%") !== "attack" && sectionOf("Attack Speed +5%") !== "attack" && sectionOf("Magical Attack Value +35") === null && sectionOf("Magic/melee attack +3%") === "mm", "a percentage of it, attack speed, the magical one and magic/melee are not");
  ok(plainOf("Attack Value +50") === 50 && plainOf("Strength +12") === 12 && plainOf("Max. HP") === 0, "the plain number");
  const bio = lv => extra.biology.findIndex(m => +m.level === lv), i92 = bio(92), i94 = bio(94), i96 = bio(96);
  ok(i92 >= 0 && i94 === i92 + 1 && i96 === i94 + 1, "the fixture has the level 92, 94 and 96 missions");
  ok(extra.biology[i92].reward.includes("Attack Value +50") && extra.biology[i94].reward.includes("Attack Value +60"), JSON.stringify(extra.biology[i94].reward));
  const s = fresh(); s.ext.level = 98; s.ext.bio.from = i92;
  const steps = existingSteps(extra, damage, s), st = k => steps.find(x => x.id === "bio:" + k);
  ok(JSON.stringify(st(i92).gain) === '{"attack":50}' && JSON.stringify(st(i94).gain) === '{"attack":60}', JSON.stringify(st(i92).gain) + JSON.stringify(st(i94).gain));
  // priced the same for every item, the two attack missions are worth doing before the level 96 one
  const px = n => (n === "Yang" ? 1 : 1000), opts = { by: "damage", stats: { attack: 2500 }, who: { level: 98, cls: 2 } };
  const all = k => { const r = rankSection(steps, k, px, 0, opts); return r.ranked.concat(r.over, r.blocked, r.later).filter(e => e.step.chain === "bio"); };
  const e = all("metins")[0];
  ok(e && (e.step.id === "bio:" + i92 || e.step.id === "bio:" + i94), "Metins: the entry ends at an attack mission, " + (e && e.step.id));
  near(e.gain, (e.step.id === "bio:" + i94 ? 110 : 50) / 2500 * 100, 1e-9, "its attack over 2,500");
  ok(rankSection(steps, "metins", px, 0, { ...opts, by: "bonus" }).ranked.filter(x => x.step.id === "bio:" + i92 || x.step.id === "bio:" + i94).length === 0, "bonus view: an attack value is no section's percentage");
  // added up: the missions done give their attack under the biologist, outside the six percentages
  s.ext.bio.from = i96;
  const r = bonusesNow(extra, damage, s, { byName: data.byName }), got = (r.parts.find(p => p.source === "bio") || { gain: {} }).gain;
  ok(got.attack === extra.biology.slice(0, i96).reduce((t, m) => t + m.reward.reduce((a, x) => a + (sectionOf(x) === "attack" ? plainOf(x) : 0), 0), 0) && got.attack >= 110 && !("attack" in r.total), JSON.stringify(got));
});
// ----- attack speed, critical hits and "Attack Value +10%": the game's conversions come with the data
const RULES = { speed: { per: 1, over: 170, attack: 2 }, crit: { per: 5, over: 100, critDmg: 1 } };
check("attack speed counts as attack value by the game's conversion, and not without it", () => {
  ok(sectionOf("Attack Speed +30%") === "speed" && plainOf("Attack Speed +30%") === 30 && gainLabel("speed").unit === "", "read from a tooltip, as points");
  near(damageGain({ attack: 2000 }, { speed: 10 }, "metins", {}, RULES), 1);              // 10 × 2 over 2,000
  near(damageGain({ attack: 2000 }, { attack: 20, speed: 10 }, "bosses", {}, RULES), 2);   // the permanent Green potion
  ok(damageGain({ attack: 2000 }, { speed: 10 }, "metins") === 0 && damageGain({ attack: 2000 }, { speed: 10 }, "metins", {}, null) === 0, "no conversion in the data: nothing");
  ok(damageGain({ attack: 2000 }, { speed: 10 }, "metins", {}, { speed: { per: 0, over: 170, attack: 2 } }) === 0, "a broken one: nothing");
  ok(damageGain({}, { speed: 10 }, "metins", {}, RULES) === 0, "no attack typed: nothing");
  ok(gainIn({ gain: { speed: 10, crit: 5, atkPct: 10 } }, "metins") === 0, "none is a section's percentage");
});
check("critical hits: more of them below 100%, and above it every 5% turns into 1% critical attack bonus", () => {
  ok(sectionOf("Chance of critical hit +15%") === "crit" && sectionOf("Chance of critical hit") === "crit" && sectionOf("Critical attack bonus +5%") === "critDmg" && sectionOf("Chance for piercing Hits") === null, "texts");
  ok(gainLabel("crit").unit === "%" && gainLabel("critDmg").unit === "%", "percentages");
  near(damageGain({}, { crit: 15 }, "metins"), 15);   // from none: 15% of the hits do twice the damage
  near(damageGain({ crit: 50, critDmg: 20 }, { crit: 10 }, "metins"), ((1 + 0.6 * 1.4) / (1 + 0.5 * 1.4) - 1) * 100);
  near(damageGain({ crit: 100, critDmg: 50 }, { critDmg: 10 }, "bosses"), (3.2 / 3 - 1) * 100);
  ok(damageGain({ crit: 120 }, { crit: 5 }, "metins") === 0, "above 100% the chance alone adds nothing");
  near(damageGain({ crit: 100 }, { crit: 5 }, "metins", {}, RULES), 1);   // 105%: +1% critical attack bonus, 2.02 over 2
  near(damageGain({ crit: 131, critDmg: 20 }, { crit: 5 }, "metins", {}, RULES), (2.54 / 2.52 - 1) * 100);   // 6% turned becomes 7%
  ok(damageGain({ crit: 131 }, { crit: 3 }, "metins", {}, RULES) === 0, "134% is still 6 whole steps of 5%");
  near(damageGain({ crit: 95 }, { crit: 10 }, "metins", {}, RULES), ((1 + 1 * 1.02) / (1 + 0.95) - 1) * 100);   // to 100%, and one step above
});
check('"Attack Value +10%" multiplies the attack: the biologist level 80 mission is 10% more damage', () => {
  ok(sectionOf("Attack Value +10%") === "atkPct" && pctOf("Attack Value +10%") === 10 && gainLabel("atkPct").unit === "%", "read as a percentage");
  near(damageGain({}, { atkPct: 10 }, "metins"), 10);
  near(damageGain({ attack: 2000, metins: 50 }, { atkPct: 10, metins: 15, attack: 20 }, "metins"), (1.1 * 1.1 * 1.01 - 1) * 100);
  const i80 = extra.biology.findIndex(m => +m.level === 80);
  ok(i80 >= 0 && extra.biology[i80].reward.includes("Attack Value +10%"), "the fixture has the level 80 mission");
  ok(JSON.stringify(existingSteps(extra, damage, fresh()).find(x => x.id === "bio:" + i80).gain) === '{"atkPct":10}', "its step");
  const i40 = extra.biology.findIndex(m => +m.level === 40), g40 = existingSteps(extra, damage, fresh()).find(x => x.id === "bio:" + i40).gain;
  ok(g40.speed === 5 && g40.metins === 3, "the level 40 mission's attack speed is read too: " + JSON.stringify(g40));
});
check("the attack is typed as its range and counted at the middle", () => {
  ok(attackMiddle(2300, 2714) === 2507 && attackMiddle(2714, 2300) === 2507 && attackMiddle(100, 101) === 100.5, "the middle, whichever end comes first");
  ok(attackMiddle(2300, 0) === 2300 && attackMiddle(0, 2714) === 2714 && attackMiddle("", undefined) === 0 && attackMiddle(-5, "x") === 0, "one end only, or nothing");
  const d = defaultSettings(data), merged = stats => mergeSettings(d, { ext: { stats } }, data).ext.stats;
  ok(d.ext.stats.atkMin === 0 && d.ext.stats.atkMax === 0 && d.ext.stats.attack === 0, "nothing typed at first");
  let m = merged({ atkMin: 2300, atkMax: 2714 });
  ok(m.attack === 2507 && m.atkMin === 2300 && m.atkMax === 2714, "the range: " + JSON.stringify(m));
  m = merged({ atkMin: 2300, atkMax: 2714, attack: 9999 });
  ok(m.attack === 2507, "the range decides, not a middle saved with it: " + m.attack);
  m = merged({ attack: 2507 });
  ok(m.attack === 2507 && m.atkMin === 2507 && m.atkMax === 2507, "saved before the range: the middle on both ends, " + JSON.stringify(m));
  m = merged({ atkMin: -3, atkMax: 2714 });
  ok(m.atkMin === 0 && m.attack === 2714, "a bad end is dropped: " + JSON.stringify(m));
});
check("stat steps rank in the damage view only, and your attack and stats are saved", () => {
  const st = [mk("s", 1, { str: 10 })];
  ok(rankSection(st, "metins", tpx, 0, { by: "bonus", stats: { attack: 2000 } }).ranked.length === 0, "bonus view: no stat steps");
  near(rankSection(st, "metins", tpx, 0, { by: "damage", stats: { attack: 2000, dex: 200 }, who: { level: 91, cls: 2, group: 1 } }).ranked[0].gain, 1);
  const d = defaultSettings(data);
  ok(d.ext.stats.attack === 0 && d.ext.stats.str === 0 && d.ext.group === 0 && !("atkBuff" in d.ext), JSON.stringify(d.ext.stats));
  const m = mergeSettings(d, { ext: { stats: { attack: 2371, str: 90, dex: "x" }, group: 1 } }, data).ext;
  ok(m.stats.attack === 2371 && m.stats.str === 90 && m.stats.dex === 0 && m.group === 1, JSON.stringify(m.stats));
  ok(mergeSettings(d, { ext: { group: 5 } }, data).ext.group === 0, "bad group");
});

// ----- what a tile or a tooltip says a bonus is
check("every bonus a permanent item or a dragon stone gives has a caption, and stat points are not a percentage", () => {
  const keys = new Set();
  for (const x of permanentItems(damage)) for (const k of Object.keys(x.gain)) keys.add(k);
  for (const b of Object.values(damage.alchemy || {})) for (const k of Object.keys(b)) keys.add(k);
  for (const k of ["monsters", "mm", "avg", "str"]) ok(keys.has(k), "the data has no " + k + " bonus: " + [...keys].join());
  for (const k of keys) for (const [lang, tx] of [["en", en], ["pt", pt]]) ok(typeof tx[gainLabel(k).key] === "string", lang + " has no text for " + gainLabel(k).key);
  ok(gainLabel("metins").key === "dmg.sec.metins" && gainLabel("mm").key === "dmg.stat.mm" && gainLabel("str").key === "dmg.stat.str", "text keys");
  for (const k of ["mm", "avg", "bosses"]) ok(gainLabel(k).unit === "%", k + " is a percentage");
  for (const k of ["str", "int", "dex", "vit", "attack"]) ok(gainLabel(k).unit === "", k + " is points, not a percentage");
});

check("a tile shows an item's name without its note in brackets", () => {
  ok(tileName("Red dew (Permanent)") === "Red dew" && tileName("Peixe Metin (Permanente)") === "Peixe Metin", "the note goes");
  ok(tileName("Clam") === "Clam" && tileName("Dragon god attack") === "Dragon god attack", "a plain name stays");
  ok(tileName("Fish (Small) (Permanent)") === "Fish (Small)", "only the last note goes");
  // every item that adds nothing by itself (it only counts towards a set) has a name left to show
  for (const x of permanentItems(damage)) if (!Object.keys(x.gain).length) ok(tileName(x.name).length > 0 && x.sets.length > 0, x.name);
});

// ----- "Calculate from what you have": the bonuses the page can add up (lib/damage/now.js)
// the fixture's damage row with the weapon stones a server lists (one that gives a bonus, one that does not)
// and the talismans: which item is each element's, and the set bonuses by set level (out of order, as a database may give them)
const talismanRow = { items: { fire: "Fire talisman", ice: "Ice talisman", lightning: "Lightning talisman", wind: "Wind talisman", dark: "Dark talisman", earth: "Earth talisman" },
  sets: [{ level: 15, gain: { metins: 5 } }, { level: 5, gain: {} }, { level: 10, gain: { monsters: 5 } }, { level: 25, gain: { mm: 5 } }, { level: 20, gain: { bosses: 5 } }, null, { level: "x", gain: {} }] };
const stoned = { ...unled, talismans: talismanRow, stones: [{ name: "Stone of monsters +4", vnum: 28437, gain: { monsters: 8 } }, { name: "Stone of attack +4", vnum: 28440, gain: {} }, null, { name: 5 }] };
const now = (s, d = stoned) => bonusesNow(extra, d, s, { byName: data.byName });
const part = (r, source) => (r.parts.find(p => p.source === source) || { gain: {} }).gain;
const same = (a, b) => JSON.stringify(Object.entries(a).filter(([, v]) => v).sort()) === JSON.stringify(Object.entries(b).filter(([, v]) => v).sort());
const six = g => Object.fromEntries(Object.entries(g).filter(([k]) => NOW_KEYS.includes(k)));   // the percentages only
const plain = { ...unled, stones: undefined, talismans: undefined };   // a server that lists no weapon stones and no talismans
check("added up, a first visit has only what the passives give at their first level", () => {
  const r = now(fresh());
  ok(r.parts.length === 1 && r.parts[0].source === "passive", r.parts.map(p => p.source).join());
  ok(same(r.total, { metins: damage.passives.brave.metins[0], dungeons: damage.passives.champ.dungeons[0], monsters: damage.passives.champ.monsters[0], avg: damage.passives.dragon.avg[0] }), JSON.stringify(r.total));
  ok(same(Object.keys(r.total), NOW_KEYS), "every bonus has a total, even 0: " + Object.keys(r.total).join());
});
check("added up, each thing the player has counts under its own source", () => {
  const s = fresh(), E = s.ext, P = damage.passives;
  E.rank = 2;
  ok(same(part(now(s), "rank"), { monsters: damage.rank[1].gain.monsters }), "rank: " + JSON.stringify(part(now(s), "rank")));
  const helm = data.items.find(i => i.cat === "Helmet" && damage.equipment[i.n]);
  E.equip.helmet = { item: helm.n, lv: helm.mx };
  const worn = Object.fromEntries(Object.entries(damage.equipment[helm.n][helm.mx]).filter(([k]) => NOW_KEYS.includes(k)));
  ok(Object.keys(worn).length > 0 && same(six(part(now(s), "equip")), worn), "equipment: " + JSON.stringify(part(now(s), "equip")));
  E.alchemy.jade = 5;
  ok(same(six(part(now(s), "alch")), { dungeons: damage.alchemy.jade.dungeons[4] }), "one stone: " + JSON.stringify(part(now(s), "alch")));
  for (const { key } of STONES) E.alchemy[key] = Math.max(E.alchemy[key], 2);
  const v = damage.alchemy.jade.dungeons[4];
  ok(part(now(s), "alch").dungeons === v + Math.floor(v * 0.2), "the set adds 20%, rounded down: " + part(now(s), "alch").dungeons);
  const sk = extra.skills.findIndex(x => sectionOf(x.bonus) === "monsters");
  E.skills[sk] = [10, 10];
  ok(same(part(now(s), "pet"), { monsters: pctOf(extra.skills[sk].levels[9].value) }), "pet skill: " + JSON.stringify(part(now(s), "pet")));
  const skin = extra.skins.findIndex(x => sectionOf(x.bonus));
  E.ownSkins[skin] = true;
  ok(same(part(now(s), "skin"), { [sectionOf(extra.skins[skin].bonus)]: pctOf(extra.skins[skin].bonus) }), "skin: " + JSON.stringify(part(now(s), "skin")));
  const ms = extra.mount.skills.findIndex(x => sectionOf(x.bonus));
  E.mount.skills[ms] = [10, 10];
  ok(same(part(now(s), "mount"), { [sectionOf(extra.mount.skills[ms].bonus)]: pctOf(extra.mount.skills[ms].levels[9].value) }), "mount skill: " + JSON.stringify(part(now(s), "mount")));
  E.bio.from = 3;
  ok(same(six(part(now(s), "bio")), { monsters: 3, metins: 3, bosses: 3 }) && part(now(s), "bio").speed === 5, "biologist: " + JSON.stringify(part(now(s), "bio")));
  for (const p of extra.passives4) E[p.key] = [40, 40];
  ok(same(six(part(now(s), "passive")), { metins: P.brave.metins[40], monsters: P.champ.monsters[40], dungeons: P.champ.dungeons[40], avg: P.dragon.avg[40] }), "passives: " + JSON.stringify(part(now(s), "passive")));
  ok(part(now(s), "set").monsters === damage.sets.find(x => x.name === "Passive Master").gain.monsters, "Passive Master follows");
  E.perms["Monster Fish (Permanent)"] = true; E.perms["Strength Fish (Permanent)"] = true;
  ok(same(part(now(s), "perm"), { monsters: 8 }), "permanent items, without stat points: " + JSON.stringify(part(now(s), "perm")));
  // the weapon: the average damage typed for it; that and the stones in it only count while a weapon is chosen
  const blade = data.items.find(i => i.cat === WEAPON_CAT);
  E.stones = { "Stone of monsters +4": true };
  E.weapon = { item: "", lv: 0, avg: 30 };
  ok(same(part(now(s), "weapon"), {}) && same(part(now(s), "stone"), {}), "no weapon chosen: " + JSON.stringify(now(s).parts.map(p => p.source)));
  E.weapon = { item: helm.n, lv: 0, avg: 30 };
  ok(same(part(now(s), "weapon"), {}) && same(part(now(s), "stone"), {}), "a helmet is no weapon");
  E.weapon = { item: blade.n, lv: 9, avg: 30 };
  ok(same(part(now(s), "weapon"), { avg: 30 }), "the weapon's average damage: " + JSON.stringify(part(now(s), "weapon")));
  E.weapon.avg = -12;
  ok(same(part(now(s), "weapon"), { avg: -12 }), "a weapon can take average damage away: " + JSON.stringify(part(now(s), "weapon")));
  E.weapon.avg = "40";
  ok(same(part(now(s), "weapon"), {}), "not a number");
  E.weapon.avg = 45;
  // weapon stones: only the ticked ones, and nothing while the data lists none
  E.stones = { "Stone of attack +4": true };
  ok(same(part(now(s), "stone"), {}), "a stone without a bonus: " + JSON.stringify(part(now(s), "stone")));
  E.stones["Stone of monsters +4"] = true;
  ok(same(part(now(s), "stone"), { monsters: 8 }), "the monster stone: " + JSON.stringify(part(now(s), "stone")));
  ok(same(part(now(s, plain), "stone"), {}) && same(part(now(s, { ...damage, stones: "x" }), "stone"), {}), "no list of stones in the data");
  // the talisman set: at the lowest level of the six
  for (const k of TALISMANS) E.talismans[k] = 25;
  E.talismans.wind = 16;
  ok(same(part(now(s), "talisman"), { monsters: 5, metins: 5 }), "talismans, lowest +16: " + JSON.stringify(part(now(s), "talisman")));
  ok(same(part(now(s, plain), "talisman"), {}), "no talismans in the data");
  // the skill group's buffs at P, from the stat points typed: nothing without a class, or in a group without one
  E.stats.int = 200; E.stats.str = 100; E.stats.dex = 50;
  ok(same(part(now(s), "skill"), {}), "no class chosen: " + JSON.stringify(part(now(s), "skill")));
  E.cls = 2; E.group = 0;
  ok(same(part(now(s), "skill"), {}), "Sura, Weapon gives attack only: " + JSON.stringify(part(now(s), "skill")));
  E.group = 1;
  ok(same(part(now(s), "skill"), { monsters: 16 }), "Sura, Black magic, 200 INT: " + JSON.stringify(part(now(s), "skill")));
  E.cls = 3;
  ok(same(part(now(s), "skill"), { monsters: 15, mm: 6 }), "Shaman, Healing, 200 INT: " + JSON.stringify(part(now(s), "skill")));
  const r = now(s);
  ok(same(r.parts.map(p => p.source), NOW_SOURCES) && r.parts.length === 14, "every source, in the card's order: " + r.parts.map(p => p.source).join());
  for (const k of NOW_KEYS) near(r.total[k], r.parts.reduce((t, p) => t + (p.gain[k] || 0), 0), 1e-9, "total " + k);
  ok(Object.keys(r.total).every(k => NOW_KEYS.includes(k)), "only the six percentages: " + Object.keys(r.total).join());
});
check("added up, Leadership's attack value is listed under the passives and stays out of the percentages", () => {
  const s = fresh(), P = damage.passives;
  ok(NOW_EXTRA.includes("attack") && NOW_EXTRA.every(k => !NOW_KEYS.includes(k)), NOW_EXTRA.join());
  let r = now(s, led);
  ok(part(r, "passive").attack === LEAD[0] && !("attack" in r.total), "level 1: " + JSON.stringify(part(r, "passive")));
  s.ext.lead = [25, 25];
  r = now(s, led);
  ok(part(r, "passive").attack === LEAD[25] && part(r, "passive").metins === P.brave.metins[0], "M6: " + JSON.stringify(part(r, "passive")));
  ok(same(r.total, now(s).total), "the six totals are the same with and without it");
  ok(!("attack" in part(now(s), "passive")), "nothing while the data lists none");
});

// ----- dragon stones and permanent items that give attack value, stat points, attack speed or critical chance
const SIX = [5, 6, 7, 9, 13, 16];
const alch = { ...damage, alchemy: { ...damage.alchemy, ruby: { str: SIX, attack: [72, 90, 115, 140, 200, 250] }, diamond: { int: SIX }, sapphire: { ...damage.alchemy.sapphire, dex: SIX } } };
check("dragon stones: the ruby's attack value and strength, the diamond's intelligence and the sapphire's dexterity", () => {
  ok(same(stoneBonus(alch, "ruby", 6, false), { str: 16, attack: 250 }) && same(stoneBonus(alch, "ruby", 6, true), { str: 19, attack: 300 }), JSON.stringify(stoneBonus(alch, "ruby", 6, true)));
  ok(same(stoneBonus(alch, "sapphire", 4, false), { metins: damage.alchemy.sapphire.metins[3], dex: 9 }), "the sapphire keeps its Metin stones");
  const s = fresh(), who = { level: 98, cls: 2, group: 0 }, step = id => alchemySteps(alch, s).find(x => x.id === id);
  ok(same(step("alch:ruby:6").gain, { str: 16, attack: 250 }), JSON.stringify(step("alch:ruby:6").gain));
  near(damageGain({ attack: 2500 }, step("alch:ruby:6").gain, "metins", who), 282 / 2500 * 100);       // 250 + 16 STR × 2 (a Sura)
  near(damageGain({ attack: 2500 }, step("alch:diamond:6").gain, "bosses", who), 28 / 2500 * 100);      // 16 INT × Enchanted Blade's 1.75
  near(damageGain({ attack: 2500, dex: 300 }, step("alch:sapphire:6").gain, "bosses", who), 0);         // DEX: no attack for a Sura, hit rating at its cap
  ok(!Object.keys(alchemySteps({ ...damage, alchemy: { ...damage.alchemy, ruby: {} } }, s).find(x => x.id === "alch:ruby:6").gain).length, "nothing while the data lists none");
  // owned: the next grade adds the difference, and the calculation lists the attack with the stones
  s.ext.alchemy.ruby = 5;
  ok(same(alchemySteps(alch, s).find(x => x.id === "alch:ruby:6").gain, { str: 3, attack: 50 }), "brilliant to excellent");
  ok(part(now(s, alch), "alch").attack === 200 && !("str" in part(now(s, alch), "alch")), JSON.stringify(part(now(s, alch), "alch")));
  // ranked in the damage view only
  const px = n => (n === "Yang" ? 1 : 1000), ruby = r => r.ranked.concat(r.over).filter(e => e.step.chain === "alch:ruby");
  ok(ruby(rankSection(alchemySteps(alch, fresh()), "metins", px, 0, { by: "damage", stats: { attack: 2500 }, who })).length === 1, "damage view");
  ok(ruby(rankSection(alchemySteps(alch, fresh()), "metins", px, 0, { by: "bonus", stats: { attack: 2500 }, who })).length === 0, "bonus view");
});
check("permanent items with an attack value, attack speed or critical chance are steps in the damage view", () => {
  const more = { ...damage, permanent: damage.permanent.concat([{ name: "Blue dew (Permanent)", vnum: 227066, gain: { attack: 30 } }, { name: "Green potion (Permanent)", vnum: 227070, gain: { attack: 20, speed: 10 } }, { name: "Critical strike", vnum: 202174, gain: { crit: 5 } }]) };
  const mine = ["Blue dew (Permanent)", "Green potion (Permanent)", "Critical strike"];
  // made up here, whatever the fixture lists for them
  const data2 = { ...more, permanent: more.permanent.filter((x, i) => !mine.includes(x.name) || i >= damage.permanent.length) };
  const st = newSteps(data2, fresh()), by = n => st.find(x => x.id === "perm:" + n);
  near(damageGain({ attack: 2000 }, by("Green potion (Permanent)").gain, "metins", {}, RULES), 2);   // 20 + 10 × 2
  near(damageGain({ attack: 2000 }, by("Blue dew (Permanent)").gain, "metins", {}, RULES), 1.5);
  near(damageGain({ crit: 100 }, by("Critical strike").gain, "bosses", {}, RULES), 1);
  ok(permanentItems(data2).filter(x => x.name === "Green potion (Permanent)").some(x => x.sets.includes("Herbalist") && x.gain.speed === 10), "the set's item carries the bonus");
  const px = n => (n === "Yang" ? 1 : 1000), opts = { by: "damage", stats: { attack: 2000, crit: 100 }, rules: RULES };
  const ranked = rankSection(st, "metins", px, 0, opts).ranked.map(e => e.step.id);
  ok(mine.every(n => ranked.includes("perm:" + n)), "ranked with the game's conversions: " + ranked.join());
  const bare = rankSection(st, "metins", px, 0, { ...opts, rules: undefined }).ranked.map(e => e.step.id);
  ok(bare.includes("perm:Blue dew (Permanent)") && !bare.includes("perm:Critical strike"), "without them a critical chance above 100% is worth nothing: " + bare.join());
  // the calculation lists them under the permanent items
  const s = fresh(); for (const n of mine) s.ext.perms[n] = true;
  ok(same(part(now(s, data2), "perm"), { attack: 50, speed: 10, crit: 5 }), JSON.stringify(part(now(s, data2), "perm")));
});
check("added up, doing a step the tab offers raises the total by what the step says", () => {
  const world = { byName: data.byName, allm: data.allm, pity: data.pity };
  const did = { "pet": (E, st) => { const [, i, L] = st.id.split(":"); E.skills[i] = [+L, +L]; }, "skin": (E, st) => { E.ownSkins[+st.id.split(":")[1]] = true; },
    "bio": (E, st) => { E.bio.from = +st.id.split(":")[1] + 1; }, "rank": (E, st) => { E.rank = +st.id.split(":")[1] + 1; }, "perm": (E, st) => { E.perms[st.id.slice(5)] = true; },
    "alch": (E, st) => { const [, key, g] = st.id.split(":"); E.alchemy[key] = +g; }, "equip": (E, st) => { const [, slot, , to] = st.id.split(":"); E.equip[slot].lv = +to; } };
  const s0 = fresh();
  s0.ext.level = 120; s0.ext.petLevel = 120; s0.ext.alchemy.sapphire = 3;
  const helm = data.items.find(i => i.cat === "Helmet" && damage.equipment[i.n]);
  s0.ext.equip.helmet = { item: helm.n, lv: 0 };
  const before = now(s0).total, seen = new Set();
  for (const st of allSteps(extra, damage, s0, world)) {
    // a first step of its chain that needs nothing else, for each kind of thing
    if (st.done || st.requires.length || !did[st.system] || seen.has(st.chain) || /^(eqsw|alch:set)/.test(st.id) || /:evo$/.test(st.id)) continue;
    seen.add(st.chain);
    const s = structuredClone(s0);
    did[st.system](s.ext, st);
    const after = now(s).total;
    for (const k of NOW_KEYS) near(after[k] - before[k], st.gain[k] || 0, 1e-9, st.id + " " + k);
  }
  for (const system of Object.keys(did)) ok([...seen].some(c => c.startsWith(system === "equip" ? "eq:" : system)), "no " + system + " step was tried: " + [...seen].join());
});
check("talismans: the data is used only with all six items, and the set levels come in order", () => {
  const tal = talismanData(stoned, data.byName);
  ok(tal && same(Object.keys(tal.items), TALISMANS) && TALISMANS.every(k => data.byName[tal.items[k]].cat === "Talisman" && tal.top[k] === 25), JSON.stringify(tal && tal.items));
  ok(tal.sets.map(x => x.level).join() === "5,10,15,20,25", "set levels: " + tal.sets.map(x => x.level).join());
  ok(talismanData(plain, data.byName) === null && talismanData({ talismans: "x" }, data.byName) === null && talismanData({ talismans: { items: [] } }, data.byName) === null, "no usable data");
  ok(talismanData({ talismans: { ...talismanRow, items: { ...talismanRow.items, wind: "Talisman of another server" } } }, data.byName) === null, "an item this site does not have");
  ok(same(talismanData({ talismans: { items: talismanRow.items } }, data.byName).sets, []), "no set list");
});
check("talismans: the set counts at the lowest of the six, and each level reached adds to the ones below", () => {
  const tal = talismanData(stoned, data.byName), all = lv => Object.fromEntries(TALISMANS.map(k => [k, lv]));
  ok(talismanSet(tal, all(-1)).level === -1 && same(talismanSet(tal, all(-1)).gain, {}), "none");
  ok(same(talismanSet(tal, { ...all(25), dark: -1 }).gain, {}) && talismanSet(tal, { ...all(25), dark: -1 }).level === -1, "five of six");
  ok(same(talismanSet(tal, all(0)).gain, {}) && talismanSet(tal, all(0)).level === 0, "all six at +0");
  ok(same(talismanSet(tal, all(9)).gain, {}), "+9");
  ok(same(talismanSet(tal, all(10)).gain, { monsters: 5 }), "+10");
  ok(same(talismanSet(tal, { ...all(20), ice: 14 }).gain, { monsters: 5 }) && talismanSet(tal, { ...all(20), ice: 14 }).level === 14, "five at +20, one at +14");
  ok(same(talismanSet(tal, all(15)).gain, { monsters: 5, metins: 5 }), "+15");
  ok(same(talismanSet(tal, all(25)).gain, { monsters: 5, metins: 5, bosses: 5, mm: 5 }), "+25");
  ok(same(talismanSet(tal, undefined).gain, {}) && same(talismanSet(tal, { fire: "9" }).gain, {}) && same(talismanSet(null, all(25)).gain, {}), "nothing typed, or no data");
});
check("the talisman levels typed are kept with the saved settings", () => {
  const s = fresh();
  ok(same(Object.keys(s.ext.talismans), TALISMANS) && Object.values(s.ext.talismans).every(v => v === -1), "a first visit has none: " + JSON.stringify(s.ext.talismans));
  const m = mergeSettings(s, { ext: { talismans: { fire: 15, ice: 0, lightning: 25, wind: 26, dark: -3, earth: "7", water: 9 } } }, data);
  ok(JSON.stringify(m.ext.talismans) === '{"fire":15,"ice":0,"lightning":25,"wind":-1,"dark":-1,"earth":-1}', JSON.stringify(m.ext.talismans));
  ok(same(mergeSettings(s, { ext: { talismans: 5 } }, data).ext.talismans, s.ext.talismans), "broken");
});
check("the weapon stones ticked are kept with the saved settings", () => {
  const s = fresh();
  ok(same(s.ext.stones, {}), "a first visit has none");
  const m = mergeSettings(s, { ext: { stones: { "Stone of monsters +4": true, "x": 1, "y": false } } }, data);
  ok(JSON.stringify(m.ext.stones) === '{"Stone of monsters +4":true}', JSON.stringify(m.ext.stones));
  ok(same(mergeSettings(s, { ext: { stones: "x" } }, data).ext.stones, {}) && same(mergeSettings(s, { ext: {} }, data).ext.stones, {}), "broken or missing");
});
check("the weapon: only the classes on the item may use it, and the saved one is read back safely", () => {
  const weapons = data.items.filter(i => i.cat === WEAPON_CAT);
  ok(weapons.length > 0 && weapons.every(w => typeof w.cls === "string" && w.cls.length > 0), "every weapon says who uses it");
  const fan = weapons.find(w => w.cls === "Shaman"), sword = weapons.find(w => /Warrior/.test(w.cls) && /Sura/.test(w.cls));
  ok(fan && sword, "a Shaman weapon and a sword for several classes");
  ok(canWield(fan, 3) && !canWield(fan, 0) && !canWield(fan, 2) && canWield(fan, -1), "a fan: Shaman only, or anyone while no class is chosen");
  ok(canWield(sword, 0) && canWield(sword, 2) && !canWield(sword, 3), "a sword: not for a Shaman");
  ok(canWield({ n: "x", cls: "" }, 1) && canWield({ n: "x" }, 1), "an item without a class list is allowed");
  for (let c = 0; c < CLASSES.length; c++) ok(weapons.some(w => canWield(w, c)), CLASSES[c] + " has no weapon");
  const s = fresh();
  ok(JSON.stringify(s.ext.weapon) === '{"item":"","lv":0,"avg":0}' && weaponOf(s.ext, data.byName) === null, "a first visit has none: " + JSON.stringify(s.ext.weapon));
  let m = mergeSettings(s, { ext: { weapon: { item: sword.n, lv: sword.mx, avg: 37, more: 1 } } }, data).ext.weapon;
  ok(JSON.stringify(m) === JSON.stringify({ item: sword.n, lv: sword.mx, avg: 37 }), JSON.stringify(m));
  m = mergeSettings(s, { ext: { weapon: { item: sword.n, lv: sword.mx + 1, avg: WEAPON_AVG[1] + 1 } } }, data).ext.weapon;
  ok(m.item === sword.n && m.lv === 0 && m.avg === 0, "a level or an average damage out of range: " + JSON.stringify(m));
  const helm = data.items.find(i => i.cat === "Helmet");
  for (const bad of [{ item: helm.n, lv: 1, avg: 5 }, { item: "A weapon of another server", lv: 1, avg: 5 }, "x", null, 5])
    ok(mergeSettings(s, { ext: { weapon: bad } }, data).ext.weapon.item === "", "not a weapon: " + JSON.stringify(bad));
  // the squares a weapon takes in its slot, from its picture: 1, 2 or 3
  ok(weaponSquares([0, 0, 32]) === 1 && weaponSquares([0, 0, 64]) === 2 && weaponSquares([0, 0, 96]) === 3, "32, 64 and 96 pixels high");
  ok(weaponSquares(undefined) === 3 && weaponSquares([0, 0]) === 3 && weaponSquares([0, 0, 0]) === 3 && weaponSquares([0, 0, 500]) === 3 && weaponSquares([0, 0, 10]) === 1, "no picture, or an odd height");
  const sq = w => weaponSquares(data.icons.cells[w.n]);
  ok(weapons.every(w => data.icons.cells[w.n]), "every weapon has a picture");
  ok(weapons.filter(w => /\b(bell|fan)$/i.test(w.n)).every(w => sq(w) === 1) && weapons.filter(w => /bow$/i.test(w.n)).every(w => sq(w) === 2), "bells and fans take 1 square, bows 2");
  ok([1, 2, 3].every(k => weapons.some(w => sq(w) === k)), "weapons of 1, 2 and 3 squares: " + weapons.map(sq).join());
  const w = weaponOf({ weapon: { item: sword.n, lv: 99, avg: 20 } }, data.byName);
  ok(w && w.item === data.byName[sword.n] && w.lv === sword.mx && w.avg === 20, "the weapon as the calculation reads it");
});
check("added up, every source has a name in both languages", () => {
  for (const src of NOW_SOURCES) for (const [lang, tx] of [["en", en], ["pt", pt]]) ok(typeof tx["dmg.now.src." + src] === "string", lang + " has no dmg.now.src." + src);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
