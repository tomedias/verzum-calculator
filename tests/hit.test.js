// Checks for the Hit damage page's formula (lib/hit.js). No test library: see index.html for how to run them.
import { hitDamage, HIT_DEFAULTS, WEAPONS, hitRate, dps, BASE_RATES, rateFor } from "../src/lib/hit.js";
import { defaultSettings, initialData, mergeSettings } from "../src/store/settings.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-6))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// a flat 1000 attack, nothing else
const base = o => ({ ...HIT_DEFAULTS, atkMin: 1000, atkMax: 1000, ...o });

check("no bonuses: a normal hit is the attack; a critical hit doubles it", () => {
  const r = hitDamage(base());
  near(r.normal.avg, 1000); near(r.crit.avg, 2000); near(r.pierce.avg, 1000); near(r.expected, 1000);
});
check("monsters and bosses multiply against a boss: 1000 × 1.1 × 1.2", () => {
  near(hitDamage(base({ monsters: 10, bosses: 20, target: "boss" })).normal.avg, 1320);
});
check("bonus groups always multiply (confirmed in game): an old 'add' setting changes nothing", () => {
  near(hitDamage(base({ monsters: 10, bosses: 20, target: "boss", stack: "add" })).normal.avg, 1320);
});
check("monster strength always counts against bosses and Metins (confirmed in game)", () => {
  near(hitDamage(base({ monsters: 10, metins: 20, target: "metin" })).normal.avg, 1320);
  ok(!("monstersOnAll" in HIT_DEFAULTS), "no switch any more");
});
check("boss strength does not count on a Metin; Metin strength does", () => {
  near(hitDamage(base({ bosses: 20, metins: 10, target: "metin" })).normal.avg, 1100);
});
check("dungeon strength only inside a dungeon", () => {
  near(hitDamage(base({ dungeons: 10 })).normal.avg, 1000);
  near(hitDamage(base({ dungeons: 10, inDungeon: true })).normal.avg, 1100);
});
check("defence comes off after the bonuses; a piercing hit ignores it", () => {
  const r = hitDamage(base({ bosses: 20, target: "boss", defence: 300 }));
  near(r.normal.avg, 900); near(r.pierce.avg, 1200);
});
check("extra attack value is added before magic/melee attack, which multiplies the attack", () => {
  near(hitDamage(base({ extraAtk: 100, mmAttack: 10 })).normal.avg, 1210);
});
check("race bonus and element (own + all elements - target's resistance) multiply", () => {
  near(hitDamage(base({ race: 10 })).normal.avg, 1100);
  near(hitDamage(base({ element: 10, allElements: 5, elementRes: 5 })).normal.avg, 1100);
});
check("average damage minus the target's resistance; skill damage for skills instead", () => {
  near(hitDamage(base({ avgDamage: 10, avgRes: 5 })).normal.avg, 1050);
  near(hitDamage(base({ avgDamage: 10, skillDamage: 20, skillRes: 5, mode: "skill" })).normal.avg, 1150);
});
check("critical attack bonus raises critical hits: × 2 × 1.2", () => {
  near(hitDamage(base({ critBonus: 20 })).crit.avg, 2400);
});
check("expected hit weighs the four kinds by the chances (resistances lower them)", () => {
  const r = hitDamage(base({ critChance: 50, pierceChance: 20, critRes: 10, defence: 200 }));
  const c = 0.4, p = 0.2;
  near(r.expected, (1 - c) * (1 - p) * 800 + c * (1 - p) * 1600 + (1 - c) * p * 1000 + c * p * 2000, 1e-6);
});
check("a range of attack gives a range of hits", () => {
  const r = hitDamage(base({ atkMin: 900, atkMax: 1100 }));
  near(r.normal.min, 900); near(r.normal.max, 1100); near(r.normal.avg, 1000);
});
check("a hit is never below 1", () => {
  near(hitDamage(base({ defence: 5000 })).normal.min, 1);
});
check("the breakdown lists each step", () => {
  const r = hitDamage(base({ monsters: 10, bosses: 20, target: "boss", defence: 100 }));
  ok(r.steps.length >= 4 && r.steps.every(s => s.key && typeof s.value === "number"), JSON.stringify(r.steps));
});
check("hit text exists in both languages", () => {
  const keys = Object.keys(en).filter(k => k.startsWith("hit.")).concat(["tab.hit"]);
  ok(keys.length > 20, "only " + keys.length);
  for (const k of keys) ok(pt[k], "pt " + k);
});

check("the page's values are saved and checked", () => {
  const data = initialData(), fresh = defaultSettings(data);
  ok(JSON.stringify(fresh.ext.hit) === JSON.stringify(HIT_DEFAULTS), "defaults");
  const m = mergeSettings(fresh, { ext: { hit: { atkMin: 1500, bosses: 25, inDungeon: true, target: "metin", stack: "add", defence: "x", mode: "fly", critChance: -5 } } }, data).ext.hit;
  ok(m.atkMin === 1500 && m.bosses === 25 && m.inDungeon === true && m.target === "metin" && !("stack" in m), "kept " + JSON.stringify(m));
  ok(m.defence === 0 && m.mode === "normal" && m.critChance === 0, "bad dropped " + JSON.stringify(m));
});

// ----- DPS: hits per second measured once per class and weapon, scaled by attack speed
check("weapons by class", () => {
  ok(WEAPONS.warrior.join() === "oneHand,twoHand" && WEAPONS.ninja.join() === "dagger,bow,oneHand" && WEAPONS.sura.join() === "oneHand" && WEAPONS.shaman.join() === "bell,fan", JSON.stringify(WEAPONS));
});
check("a measurement gives the hit rate, scaled by attack speed", () => {
  const m = { hits: 12, seconds: 10, atkSpeed: 100 };
  near(hitRate(m, 100), 1.2); near(hitRate(m, 150), 1.8);
  near(hitRate({ hits: 15, seconds: 10, atkSpeed: 150 }, 100), 1);
  ok(hitRate(null, 100) === null && hitRate({ hits: 0, seconds: 10, atkSpeed: 100 }, 100) === null, "no measurement");
});
check("DPS is the average hit times hits per second, with +10% attack speed for comparison", () => {
  const r = dps(5000, { hits: 12, seconds: 10, atkSpeed: 100 }, 120);
  near(r.rate, 1.44); near(r.dps, 7200); near(r.dpsPlus10, 5000 * 1.2 * 1.3);
  ok(dps(5000, null, 120) === null, "nothing measured");
});
check("class, weapon, attack speed and measurements are saved and checked", () => {
  const data = initialData(), fresh = defaultSettings(data);
  ok(fresh.ext.hit.cls === "warrior" && fresh.ext.hit.weapon === "oneHand" && fresh.ext.hit.atkSpeed === 100 && JSON.stringify(fresh.ext.hit.rates) === "{}", "defaults");
  const m = mergeSettings(fresh, { ext: { hit: { cls: "shaman", weapon: "fan", atkSpeed: 140, rates: { "shaman:fan": { hits: 14, seconds: 10, atkSpeed: 140 }, "bad:key": { hits: 1, seconds: 1, atkSpeed: 100 }, "ninja:dagger": { hits: -1, seconds: 10, atkSpeed: 100 } } } } }, data).ext.hit;
  ok(m.cls === "shaman" && m.weapon === "fan" && m.atkSpeed === 140, "kept");
  ok(Object.keys(m.rates).join() === "shaman:fan", Object.keys(m.rates).join());
  const w = mergeSettings(fresh, { ext: { hit: { cls: "sura", weapon: "bell" } } }, data).ext.hit;
  ok(w.cls === "sura" && w.weapon === "oneHand", "a weapon the class cannot use falls back");
});

check("built-in rates measured in game: two-handed 3.18, single-handed 3.31 hits per second at 170% attack speed", () => {
  near(hitRate(BASE_RATES.twoHand, 170), 3.18); near(hitRate(BASE_RATES.oneHand, 170), 3.31);
  for (const w of ["dagger", "bell", "fan"]) near(hitRate(BASE_RATES[w], 170), 3.31);
  ok(!BASE_RATES.bow, "no rate known for the bow");
});
check("your own count replaces the built-in rate for that class and weapon", () => {
  const own = { hits: 30, seconds: 10, atkSpeed: 150 };
  ok(rateFor({ cls: "warrior", weapon: "twoHand", rates: {} }) === BASE_RATES.twoHand, "built-in");
  ok(rateFor({ cls: "warrior", weapon: "twoHand", rates: { "warrior:twoHand": own } }) === own, "own");
  ok(rateFor({ cls: "shaman", weapon: "bell", rates: { "warrior:twoHand": own } }) === BASE_RATES.bell, "other weapon keeps built-in");
  ok(rateFor({ cls: "ninja", weapon: "bow", rates: {} }) === null, "bow has none");
  near(dps(38000, rateFor({ cls: "warrior", weapon: "twoHand", rates: {} }), 170).dps, 38000 * 3.18);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
