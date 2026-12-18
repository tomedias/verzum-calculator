// Checks for the Damage tab (lib/damage/, data/damage.js). No test library: see index.html for how to run them.
import { damage } from "../src/data/damage.js";
import { extra } from "../src/data/defaults.js";
import { SECTIONS, sectionOf, pctOf, existingSteps, newSteps, allSteps } from "../src/lib/damage/steps.js";
import { priceOf, bill, bookPassiveLines } from "../src/lib/bills.js";
import { defaultSettings, initialData } from "../src/store/settings.js";

const fresh = () => defaultSettings(initialData());
const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-9))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// ----- the generated data
check("damage data has every part", () => {
  for (const k of ["passives", "sets", "rank", "buffi", "guild", "temporary"]) ok(k in damage, k);
});
check("passive tables have 41 levels and never fall", () => {
  for (const [key, secs] of Object.entries(damage.passives)) for (const [sec, arr] of Object.entries(secs)) {
    ok(SECTIONS.includes(sec), sec); ok(arr.length === 41, key + " " + arr.length);
    for (let i = 1; i < 41; i++) ok(arr[i] >= arr[i - 1], key + " falls at " + i);
  }
});
check("brave warrior gives 10% Metin at P and 2% at level 1", () => {
  ok(damage.passives.brave.metins[40] === 10 && damage.passives.brave.metins[0] === 2, "values");
});
check("rank: Heroic 3%, Divine 5% monsters", () => {
  ok(damage.rank[0].gain.monsters === 3 && damage.rank[1].gain.monsters === 5, "rank");
});
check("buffi has 3 full and 3 Gaya items, one of each per section", () => {
  ok(damage.buffi.length === 6, "count");
  for (const s of ["monsters", "metins", "bosses"]) ok(damage.buffi.filter(b => b.section === s).length === 2, s);
});
check("guild tables have 5 rising levels per section", () => {
  for (const s of SECTIONS) { const a = damage.guild[s]; ok(a.length === 5 && a[4] >= a[0], s); }
});

// ----- steps from the systems the site already has
check("sectionOf reads the four and ignores the rest", () => {
  ok(sectionOf("Strength against monsters +3%") === "monsters", "m");
  ok(sectionOf("Strength against Metin stones") === "metins", "t");
  ok(sectionOf("Strength against bosses +5%") === "bosses", "b");
  ok(sectionOf("Strong against open-world bosses +1%") === "bosses", "open-world");
  ok(sectionOf("Strength in dungeons +5%") === "dungeons", "d");
  for (const x of ["Strength against all races +8%", "Magic/melee attack +5%", "Strong against Half Humans", "Power against Razador and Nemere", "Strength against all elements", "Defense against monsters +10%"]) ok(sectionOf(x) === null, x);
});
check("pctOf", () => { near(pctOf("+3%"), 3); near(pctOf("0.5%"), 0.5); near(pctOf("Attack Value +50"), 0); });
check("pet Monster Power level 1 is 0.5% monsters, 5kk + 1 emerald", () => {
  const st = existingSteps(extra, damage, fresh()).find(s => s.id === "pet:0:1");
  near(st.gain.monsters, 0.5); ok(st.lines[0].yang === 5000000, "yang"); ok(!st.done, "done");
});
check("pet skills with no section (critical chance) give no steps", () => {
  ok(!existingSteps(extra, damage, fresh()).some(s => s.id.startsWith("pet:1:")), "crit");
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

// ----- rank, Buffi, guild and temporary buffs
// the settings Task 5 adds to the defaults; set here so these checks do not depend on it
const withNew = s => { s.ext.level = 1; s.ext.petLevel = 1; s.ext.rank = 0; s.ext.buffi = { monsters: 0, metins: 0, bosses: 0 }; s.ext.married = false; s.ext.guild = { monsters: 0, metins: 0, bosses: 0, dungeons: 0 }; return s; };
check("rank Divine adds 2% over Heroic", () => {
  const st = newSteps(damage, withNew(fresh())).find(s => s.id === "rank:1");
  near(st.gain.monsters, 2); ok(st.requires[0] === "rank:0", "req");
  ok(st.lines[0].mult === 15 && st.lines[0].yang === 50000000, "15 fruits (M)");
});
check("rank already Heroic: rank:0 done", () => {
  const s = withNew(fresh()); s.ext.rank = 1;
  const st = newSteps(damage, s);
  ok(st.find(x => x.id === "rank:0").done && !st.find(x => x.id === "rank:1").done, "done");
});
check("full love bracelet over the Gaya one adds 1%", () => {
  const s = withNew(fresh()); s.ext.buffi.monsters = 1;
  near(newSteps(damage, s).find(x => x.id === "buffi:monsters:full").gain.monsters, 1);
});
check("full love items need marriage", () => {
  const st = newSteps(damage, withNew(fresh())).find(x => x.id === "buffi:bosses:full");
  ok(st.gates.some(g => g.kind === "married" && g.have === false), "gate");
});
check("guild boss damage needs monster damage 5/5", () => {
  const st = newSteps(damage, withNew(fresh())).find(s => s.id === "guild:bosses:1");
  ok(st.kind === "nonYang" && st.gates.some(g => g.kind === "guild" && g.need === 5), "gate");
});
check("temporary buffs are kind temporary", () => {
  const t = newSteps(damage, withNew(fresh())).filter(s => s.system === "temp");
  ok(t.length === 3 && t.every(s => s.kind === "temporary" && !s.done), "kind");
});
check("allSteps has unique ids and every requires exists", () => {
  const st = allSteps(extra, damage, withNew(fresh())), ids = new Set(st.map(s => s.id));
  ok(ids.size === st.length, "unique");
  for (const s of st) for (const r of s.requires) ok(ids.has(r), s.id + " needs unknown " + r);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
