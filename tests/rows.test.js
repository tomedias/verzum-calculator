// Checks for the page data built from database rows (store/rows.js). No test library: see index.html for how to run them.
import { REQUIRED_ROWS, missingRows, baseData } from "../src/store/rows.js";
import { defaultSettings, mergeSettings } from "../src/store/settings.js";
import { applyShared } from "../src/store/shared.js";
import { tabsOf, languagesOf } from "../src/lib/site.js";
import { translateName } from "../src/lib/names.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";
import { rows } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
// a check that returns a promise is finished when the promise is: await those
const check = (name, fn) => {
  const pass = () => results.push("PASS  " + name), fail = e => results.push("FAIL  " + name + ": " + e.message);
  try { const r = fn(); return r && r.then ? r.then(pass, fail) : pass(); } catch (e) { fail(e); }
};

const without = key => ({ ...rows, settings: rows.settings.filter(r => r.key !== key) });
const withRow = (key, value) => ({ ...rows, settings: rows.settings.filter(r => r.key !== key).concat({ key, value }) });
check("the fixture lacks nothing", () => ok(missingRows(rows).length === 0, missingRows(rows).join()));
check("each required row is reported when absent", () => {
  for (const k of REQUIRED_ROWS) ok(missingRows(without(k)).includes(k), k);
  ok(missingRows({ ...rows, items: [] }).includes("items"), "items");
});
check("a malformed required row counts as missing", () => {
  ok(missingRows(withRow("icons", { sheet: "x", cols: 20 })).includes("icons"), "icons without cells");
  ok(missingRows(withRow("site", { name: "V", tabs: "all", languages: ["en"] })).includes("site"), "tabs not a list");
  ok(missingRows(withRow("scrolls", ["a", "b"])).includes("scrolls"), "two scrolls");
  ok(missingRows(withRow("extra", { skills: [] })).includes("extra"), "extra without mount");
});
check("page data has every field", () => {
  const d = baseData(rows);
  for (const k of ["items","byName","cats","mats","xmats","allm","extra","pity","crafts","priceAge","freshness","site","scrolls","icons","names","vnums","damage","defaults"]) ok(k in d, k);
  ok(d.allm.length === d.mats.length + d.xmats.length && d.mats.length === 24, "materials");
  ok(d.damage.recipes && Array.isArray(d.damage.leftOut), "damage recipes");
});
check("optional rows may be absent", () => {
  const d = baseData(["names","vnums","damage","damageRecipes","crafts","freshness"].reduce((r, k) => ({ ...r, settings: r.settings.filter(x => x.key !== k) }), rows));
  ok(d.damage === null && Object.keys(d.vnums).length === 0 && Object.keys(d.names).length === 0, "empty");
  ok(defaultSettings(d).prices && mergeSettings(defaultSettings(d), { prices: {}, ext: { sets: { x: true } } }, d), "settings still build");
});
check("an unknown start item falls back to the first item", () => {
  const s = rows.settings.find(r => r.key === "site").value, d = baseData(withRow("site", { ...s, start: { item: "No such item", picks: {} } }));
  ok(d.defaults.sel.item === d.items[0].n, d.defaults.sel.item);
});
check("old saved settings with unknown names still load", () => {
  const d = baseData(rows), s = mergeSettings(defaultSettings(d), { prices: { "No such material": 5 }, sel: { item: "No such item", frm: 0, to: 9, evo: false } }, d);
  const out = applyShared(s, d, rows.prices, rows.settings, rows.items, rows.pity, []);
  // the item the site starts on is shown instead, as it always was
  ok(out.settings.sel.item === rows.settings.find(r => r.key === "site").value.start.item && !("No such material" in out.settings.prices), out.settings.sel.item);
});
check("a price changed in this browser is the one in use, also for a name only the price rows bring", () => {
  // what a reload does: the saved settings are read first (they hold the visitor's change), then the rows are laid over
  const d = baseData(rows), known = d.allm[0], only = "A material only the price rows know";
  const prices = rows.prices.concat({ name: only, price: 5 });
  const saved = { prices: { [known]: 111, [only]: 222 }, over: { [known]: 111, [only]: 222 } };
  const out = applyShared(mergeSettings(defaultSettings(d), saved, d), d, prices, rows.settings, rows.items, rows.pity, []);
  ok(out.settings.prices[known] === 111, "a material the site knows: " + out.settings.prices[known]);
  ok(out.data.allm.includes(only) && out.settings.prices[only] === 222, "one from the price rows: " + out.settings.prices[only]);
  // with no change of the visitor's, the shared price
  const plain = applyShared(mergeSettings(defaultSettings(d), null, d), d, prices, rows.settings, rows.items, rows.pity, []);
  ok(plain.settings.prices[only] === 5 && !(only in plain.settings.over), "the shared price: " + plain.settings.prices[only]);
});
check("a malformed damage row reads as no damage data", () => {
  for (const bad of [{ rank: [] }, "x", [], { rank: [], temporary: [], sets: {} }]) {
    const d = baseData(withRow("damage", bad));
    ok(d.damage === null, JSON.stringify(bad)); ok(defaultSettings(d).prices, "settings");
  }
  ok(baseData(rows).damage, "the fixture has its damage data");
});
check("malformed optional rows read as empty", () => {
  const bad = { names: "x", vnums: 5, damageRecipes: [], crafts: {} };
  const d = baseData(Object.entries(bad).reduce((r, [key, value]) => ({ ...r, settings: r.settings.filter(x => x.key !== key).concat({ key, value }) }), rows));
  const empty = (v, what) => ok(JSON.stringify(v) === "{}", what + " " + JSON.stringify(v));
  empty(d.names, "names"); empty(d.vnums, "vnums"); empty(d.damage.recipes, "recipes");
  ok(Array.isArray(d.damage.leftOut) && !d.damage.leftOut.length && Array.isArray(d.crafts) && !d.crafts.length, "lists");
  empty(baseData(withRow("names", { pt: "x" })).names.pt, "names.pt");
  const r = baseData(withRow("damageRecipes", { recipes: [], leftOut: "x" })).damage;
  empty(r.recipes, "recipes inside"); ok(Array.isArray(r.leftOut) && !r.leftOut.length, "leftOut inside");
  ok(defaultSettings(d).prices, "settings");
});
check("extra whose mount has no skills list counts as missing", () => {
  const extra = rows.settings.find(r => r.key === "extra").value;
  for (const mount of [{}, { skills: {} }]) ok(missingRows(withRow("extra", { ...extra, mount })).includes("extra"), JSON.stringify(mount));
  ok(missingRows(rows).length === 0, "the fixture lacks nothing");
});
check("extra is missing when any of its parts is absent or of another shape", () => {
  const extra = rows.settings.find(r => r.key === "extra").value;
  const reported = change => missingRows(withRow("extra", { ...extra, ...change })).includes("extra");
  for (const k of ["tools", "evo", "skills", "skins", "book", "passive", "pbooks", "crp", "esp", "mount", "biology", "passives4"]) {
    const { [k]: _, ...rest } = extra;
    ok(missingRows(withRow("extra", rest)).includes("extra"), k + " removed"); ok(reported({ [k]: 5 }), k + " a number"); ok(reported({ [k]: {} }), k + " an empty object");
  }
  for (const k of ["evo", "skills", "levels"]) ok(reported({ mount: { ...extra.mount, [k]: 5 } }), "mount." + k);
  ok(missingRows(rows).length === 0, "the fixture lacks nothing");
});
check("material names that are not text count as missing", () => {
  const m = rows.settings.find(r => r.key === "materials").value;
  for (const k of ["upgrade", "extra"]) ok(missingRows(withRow("materials", { ...m, [k]: [...m[k], 5] })).includes("materials"), k);
});
check("a translation that is not text is ignored", () => {
  const pt = baseData(withRow("names", { pt: { Clam: 5, "Soul stone": { a: 1 }, "Zen bean": "Feijão" } })).names.pt;
  ok(translateName(pt, "Clam") === "Clam" && translateName(pt, "Clam (PvP)") === "Clam (PvP)" && translateName(pt, "Soul stone / Zen bean") === "Soul stone / Feijão", "shown: " + translateName(pt, "Clam"));
});
// Runs fn and returns what it logged as errors, so an expected message does not reach the console.
function errorsOf(fn) {
  const real = console.error, seen = [];
  console.error = (...args) => seen.push(args.map(String).join(" "));
  try { fn(); } finally { console.error = real; }
  return seen;
}
check("damage data that cannot be used costs only the Damage tab", () => {
  const damage = rows.settings.find(r => r.key === "damage").value, made = rows.settings.find(r => r.key === "damageRecipes").value;
  const token = damage.rank[0].fruit.items[0][0], recipe = items => withRow("damageRecipes", { ...made, recipes: { ...made.recipes, [token]: { yang: 0, items } } });
  const bad = {
    "a recipe without items": recipe(undefined),
    "a recipe that names itself": recipe([[token, 1]]),
    "two recipes that name each other": withRow("damageRecipes", { ...made, recipes: { ...made.recipes, [token]: { yang: 0, items: [["Loop", 1]] }, Loop: { yang: 0, items: [[token, 1]] } } }),
    "a rank without fruit": withRow("damage", { ...damage, rank: [{ name: "Heroic" }] }),
  };
  for (const what in bad) {
    ok(missingRows(bad[what]).length === 0, what + ": missing");
    let d;
    const seen = errorsOf(() => { d = baseData(bad[what]); defaultSettings(d); });
    ok(d.damage === null && d.items.length === rows.items.length && !d.xmats.includes(token), what + ": damage data kept");
    ok(seen.length === 1 && /damage/i.test(seen[0]), what + ": logged " + JSON.stringify(seen));
  }
  let d;
  ok(errorsOf(() => { d = baseData(rows); }).length === 0 && d.damage && d.xmats.includes(token), "the fixture");
});
const site = { tabs: ["prices", "damage", "nope", "admin", "calculator"], languages: ["pt", "xx"] };
check("tabsOf keeps the site's order and only tabs the code has", () => ok(tabsOf(site, ["calculator", "prices", "damage", "admin"], true).join() === "prices,damage,calculator", "tabs"));
check("tabsOf drops damage without its data", () => ok(tabsOf(site, ["calculator", "prices", "damage"], false).join() === "prices,calculator", "tabs"));
check("tabsOf drops compare without the damage data", () => ok(tabsOf({ tabs: ["prices", "compare"] }, ["prices", "compare"], false).join() === "prices" && tabsOf({ tabs: ["prices", "compare"] }, ["prices", "compare"], true).join() === "prices,compare", "tabs"));
check("tabsOf never returns nothing", () => ok(tabsOf({ tabs: ["nope"] }, ["calculator", "prices"], true).join() === "calculator", "tabs"));
check("languagesOf offers only languages the code has", () => ok(languagesOf(site, ["en", "pt"]).join() === "pt" && languagesOf({ languages: [] }, ["en", "pt"]).join() === "en", "languages"));
check("no interface text names the server", () => { for (const [l, d] of [["en", en], ["pt", pt]]) for (const k in d) ok(!/verzum/i.test(d[k]), l + " " + k); });
await check("no source file imports built-in game data", async () => {
  for (const f of ["src/store/useApp.js", "src/store/settings.js", "src/store/shared.js", "src/i18n/index.jsx", "src/components/Icon.jsx", "src/components/Header.jsx", "src/lib/wikiTip.js", "src/lib/damage/steps.js"]) {
    const res = await fetch("../" + f, { cache: "no-store" });
    ok(res.ok, f + " is not there");
    const text = await res.text();
    ok(!/from "[^"]*(\/data\/|names\.pt|assets\/(logo|sprite))/.test(text), f);
  }
  ok((await fetch("../src/data/items.js", { cache: "no-store" })).status === 404, "src/data is still there");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
