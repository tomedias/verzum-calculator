// Checks that nothing the page shows depends on the key order of an object from the database: Postgres `jsonb` does not
// keep it. No test library: see index.html for how to run them.
import { builtInRows } from "../src/data/asRows.js";
import { baseData } from "../src/store/rows.js";
import { defaultSettings, damageItemNames } from "../src/store/settings.js";
import { applyShared, makePublished } from "../src/store/shared.js";
import { diffList } from "../src/store/admin.js";
import { priceOf } from "../src/lib/bills.js";
import { dbKeys } from "../src/lib/keyOrder.js";
import { SECTIONS, EQUIP_SLOTS, CLASSES, allSteps, equipmentSteps, permanentItems, bonusSections } from "../src/lib/damage/steps.js";
import { rankSection } from "../src/lib/damage/rank.js";
import { rows, data, fresh } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// A deep copy with every object's keys in reverse order; arrays keep theirs.
const keysReversed = v => Array.isArray(v) ? v.map(keysReversed)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).reverse().map(k => [k, keysReversed(v[k])])) : v;
const value = key => rows.settings.find(r => r.key === key).value;
const builtIn = builtInRows({ logo: "", sheet: "" });

// Every list must be the same text on both sides; all that differ are named together.
function sameLists(got, wanted) {
  const bad = Object.keys(wanted).filter(k => JSON.stringify(got[k]) !== JSON.stringify(wanted[k])).map(k => {
    const a = JSON.stringify(got[k]), b = JSON.stringify(wanted[k]);
    let i = 0; while (a[i] === b[i]) i++;
    return k + " (…" + a.slice(Math.max(0, i - 40), i + 60) + "… instead of …" + b.slice(Math.max(0, i - 40), i + 60) + "…)";
  });
  ok(!bad.length, bad.join("; "));
}

const world = { byName: data.byName, allm: data.allm, pity: data.pity };
const slotItems = data.items.filter(it => EQUIP_SLOTS.some(s => s.cat === it.cat));
// a player with an item in every slot and some stones, everything priced: every kind of step is ranked
function dressed() {
  const s = fresh();
  for (const m of data.allm) s.prices[m] = 100000;
  Object.assign(s.ext, { level: 100, petLevel: 100, cls: 0 });
  for (const { slot, cat } of EQUIP_SLOTS) s.ext.equip[slot] = { item: slotItems.find(it => it.cat === cat).n, lv: 2 };
  Object.assign(s.ext.alchemy, { jade: 4, onyx: 5, garnet: 1 });
  return s;
}
const stepText = steps => steps.map(s => [s.id, s.label, s.labelArgs, s.requires]);
// the steps for every piece of equipment and class, which decide on whether two levels' bonuses are the same
const everyEquipment = damage => slotItems.flatMap(it => CLASSES.map((_, cls) => {
  const s = fresh();
  s.ext.cls = cls; s.ext.equip[EQUIP_SLOTS.find(x => x.cat === it.cat).slot] = { item: it.n, lv: 0 };
  return stepText(equipmentSteps(world, damage, s));
}));
const ranking = damage => {
  const s = dressed(), steps = allSteps(data.extra, damage, s, world);
  return SECTIONS.flatMap(sec => ["bonus", "damage"].map(by => {
    const r = rankSection(steps, sec, priceOf(s), 0, { by, stats: s.ext.stats, who: { level: 100, cls: 0, group: 0 } });
    return ["ranked", "over", "blocked", "later"].map(k => r[k].map(e => [e.step.id, e.bundle.map(x => x.id)])).concat(r.missing);
  }));
};
// the field names of a value, in the order the Admin tab lists them, all the way down
const fields = v => Array.isArray(v) ? v.map(fields) : v && typeof v === "object" ? dbKeys(v).map(k => [k, fields(v[k])]) : 0;
// the review list when every number of every section was changed
const plusOne = v => typeof v === "number" ? v + 1 : Array.isArray(v) ? v.map(plusOne) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plusOne(x)])) : v;
function review(from) {
  const d = baseData(from), p = makePublished(from.settings, from.items, from.pity, applyShared(defaultSettings(d), d, from.prices, from.settings, from.items, from.pity, []).data);
  const name = p.order[0];
  const draft = { rules: plusOne(p.rules), recipes: plusOne(p.recipes), extra: plusOne(p.extra), items: { [name]: plusOne(p.items[name].data) }, pity: {} };
  return diffList(draft, p).map(x => [x.section, ...x.path]);
}

const reversed = keysReversed(rows);
check("database key order changes nothing the page builds", () => {
  const lists = from => {
    const d = baseData(from), s = fresh();
    return {
      xmats: d.xmats, allm: d.allm, mats: d.mats, scrolls: d.scrolls,
      "allSteps, fresh player": stepText(allSteps(d.extra, d.damage, s, d)),
      "allSteps, equipped player": stepText(allSteps(d.extra, d.damage, dressed(), d)),
      "equipmentSteps, every item and class": everyEquipment(d.damage),
      "rankSection, entries and what they include": ranking(d.damage),
      permanentItems: permanentItems(d.damage).map(x => x.name),
      damageItemNames: damageItemNames(d.damage),
      "bonusSections, permanent items": permanentItems(d.damage).map(x => bonusSections(x.gain)),
      "bonusSections, every equipment level": slotItems.map(it => (d.damage.equipment[it.n] || []).map(bonusSections)),
      "parts of extra": Object.keys(d.extra),
      "starting settings": [defaultSettings(d).rules, defaultSettings(d).prices, defaultSettings(d).plans],
      "fields on the Admin tab": Object.entries(d.extra).map(([k, v]) => [k, fields(v)]),
      "diffList, the review before publishing": review(from),
    };
  };
  sameLists(lists(reversed), lists(rows));
});
check("Damage tab steps from the database come out in the same order as from the built-in files", () => {
  const db = baseData(rows).damage, own = baseData(builtIn).damage;
  const lists = damage => ({
    "allSteps, fresh player": stepText(allSteps(data.extra, damage, fresh(), world)),
    "allSteps, equipped player": stepText(allSteps(data.extra, damage, dressed(), world)),
    "equipmentSteps, every item and class": everyEquipment(damage),
    "rankSection, entries and what they include": ranking(damage),
    permanentItems: permanentItems(damage).map(x => x.name),
  });
  sameLists(lists(db), lists(own));
});
check("the parts of extra and the rules keep the order of the built-in files", () => {
  const db = baseData(rows), own = baseData(builtIn), raw = key => builtIn.settings.find(r => r.key === key).value;
  sameLists({ extra: Object.keys(db.extra), rules: Object.keys(db.defaults.rules) }, { extra: Object.keys(raw("extra")), rules: Object.keys(raw("rules").rules) });
  sameLists({ extra: Object.keys(own.extra) }, { extra: Object.keys(raw("extra")) });
  // a part or rule this version does not know is kept, after the known ones
  const odd = baseData({ ...rows, settings: rows.settings.map(r => (r.key === "extra" ? { ...r, value: { zz: 1, ...r.value } } : r)) });
  ok(odd.extra.zz === 1 && Object.keys(odd.extra).pop() === "zz", Object.keys(odd.extra).join());
});
check("the Admin tab lists fields in the order the database returns them, as it does today", () => {
  const walk = (v, path) => {
    if (!v || typeof v !== "object") return;
    if (!Array.isArray(v)) ok(dbKeys(v).join() === Object.keys(v).join(), path + ": " + dbKeys(v).join() + " instead of " + Object.keys(v).join());
    for (const k in v) walk(v[k], path + "." + k);
  };
  for (const k of ["extra", "rules", "recipes"]) walk(value(k), k);
  rows.items.forEach(r => walk(r.data, r.name));
  ok(dbKeys({ passive: 1, evo: 1, levels: 1, crp: 1, skills: 1 }).join() === "crp,evo,levels,skills,passive", "shorter keys first, then alphabetical");
});
check("a bonus map's sections come in the page's order", () => {
  ok(bonusSections({ str: 1, mm: 1, avg: 1, dungeons: 1, metins: 1, monsters: 1 }).join() === "monsters,metins,dungeons,avg,mm,str", bonusSections({ str: 1, mm: 1, monsters: 1 }).join());
  ok(bonusSections({ zz: 1, odd: 1, bosses: 1 }).join() === "bosses,odd,zz" && bonusSections({}).length === 0, "unknown ones last");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
