// Checks for the wiki tooltip helpers. No test library: open tests/wikitip.html through a static server (see index.html).
import { vnumFor, tipUrl, fetchTip, clearTipCache, cleanLines, placeTip } from "../src/lib/wikiTip.js";
import { translateName } from "../src/lib/names.js";
import { safeAddress } from "../src/lib/site.js";
import { data } from "./fixture.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const checkAsync = async (name, fn) => { try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const { byName, vnums } = data;
const IMAGES = "https://images.verzum.to/";

check("equipment: the wiki number is the id plus the upgrade level", () => {
  ok(vnumFor("Monk plate armour", 0, byName, vnums) === 11200, "+0 " + vnumFor("Monk plate armour", 0, byName, vnums));
  ok(vnumFor("Monk plate armour", 7, byName, vnums) === 11207, "+7 " + vnumFor("Monk plate armour", 7, byName, vnums));
});
check("a level past the item's max is held at the max; a missing level is +0", () => {
  ok(vnumFor("Monk plate armour", 15, byName, vnums) === 11209, "past max");
  ok(vnumFor("Monk plate armour", undefined, byName, vnums) === 11200, "no level");
});
check("materials and scrolls come from the vnums row", () => {
  ok(vnumFor("Emerald Gemstone", 0, byName, vnums) === 100041, "emerald " + vnumFor("Emerald Gemstone", 0, byName, vnums));
  ok(vnumFor("Blessing Scroll", 0, byName, vnums) === vnums["Blessing Scroll"] && vnums["Blessing Scroll"] > 0, "blessing");
  ok(vnumFor("Blessing scroll", 0, byName, vnums) === vnums["Blessing Scroll"], "other spelling");
});
check("every upgrade material and scroll has a wiki number", () => {
  const miss = data.allm.slice(0, 24).filter(n => !vnumFor(n, 0, byName, vnums));
  ok(!miss.length, "missing: " + miss.join(", "));
});
check("an unknown name, or a tool with no id, has none", () => {
  ok(vnumFor("Nothing like this", 0, byName, vnums) === 0, "unknown");
  ok(vnumFor("Fishing pole", 3, byName, vnums) === 0, "tool");
});
check("the address goes to the wiki-tip function, English unless Portuguese", () => {
  ok(/\/functions\/v1\/wiki-tip\?vnum=17225&lang=pt$/.test(tipUrl(17225, "pt")), tipUrl(17225, "pt"));
  ok(/lang=en$/.test(tipUrl(1, "de")), tipUrl(1, "de"));
});
check("lines keep text, colour, gap and title; broken ones are dropped", () => {
  const l = cleanLines([
    { text: "Soul crystal earrings +5", color: "F2E7C1", kind: "title" },
    { text: "From Level: 75", color: "C2C2C2", kind: "level", gap: 5 },
    { text: "Strength +14", color: "javascript:alert(1)", kind: "apply" },
    null, "junk", { text: "", kind: "ore_slots" }, { kind: "bar" },
  ], undefined, IMAGES);
  ok(l.length === 4, "count " + l.length);
  ok(l[0].title && l[0].color === "#F2E7C1", "title " + JSON.stringify(l[0]));
  ok(l[1].gap && !l[1].title && l[1].color === "#C2C2C2", "gap " + JSON.stringify(l[1]));
  ok(l[2].color === "" && l[2].text === "Strength +14", "bad colour " + JSON.stringify(l[2]));
  ok(l[3].bar, "bar");
  ok(cleanLines("nope", undefined, IMAGES).length === 0, "not a list");
});
check("coloured pieces and small icons in a line", () => {
  const l = cleanLines([{ kind: "x", runs: [{ text: "Red", color: "ff0000" }, { icon: 50634 }, { icon: "../evil" }] }], "https://images.verzum.to/item/{vnum}.png", IMAGES);
  ok(l.length === 1 && l[0].runs.length === 2, JSON.stringify(l));
  ok(l[0].runs[0].color === "#ff0000" && l[0].runs[1].img === "https://images.verzum.to/item/50634.png", JSON.stringify(l[0].runs));
  ok(cleanLines([{ runs: [{ icon: 1 }] }], "https://elsewhere.example/{vnum}.png", IMAGES).length === 0, "foreign picture address kept");
});
check("without wiki numbers a material has no tooltip, equipment still has", () => {
  ok(vnumFor("Emerald Gemstone", 0, data.byName, {}) === 0 && vnumFor("Monk plate armour", 2, data.byName, {}) === 11202, "numbers");
});
check("pictures from another host are dropped", () => {
  const l = cleanLines([{ text: "a" }, { runs: [{ icon: "5" }] }], "https://elsewhere.example/{vnum}.png", "https://images.verzum.to/");
  ok(l.length === 1, JSON.stringify(l));
  for (const none of ["", undefined]) ok(cleanLines([{ runs: [{ icon: "5" }] }], "https://images.verzum.to/item/{vnum}.png", none).length === 0, "picture kept without an images address: " + none);
});
check("names translate from the map they are given", () => {
  ok(translateName({ Clam: "Amêijoa" }, "Clam") === "Amêijoa" && translateName(undefined, "Clam") === "Clam" && translateName({ Clam: "Amêijoa" }, "Clam (PvP)") === "Amêijoa (PvP)", "names");
});
check("only plain https addresses are used for pictures", () => {
  ok(safeAddress("https://x.supabase.co/a.png") !== "", "allowed");
  ok(safeAddress('https://x/a.png") url(') === "" && safeAddress("javascript:1") === "" && safeAddress("http://elsewhere.example/a.png") === "" && safeAddress("http://localhost:8790/src/assets/sprite.png") === "" && safeAddress(undefined) === "", "refused");
});
check("placement: below-right of the mouse when there is room", () => {
  const p = placeTip({ x: 100, y: 100 }, null, { width: 200, height: 150 }, { width: 1000, height: 800 });
  ok(p.left === 116 && p.top === 116, JSON.stringify(p));
});
check("placement: left of the mouse at the right edge, above it at the bottom", () => {
  const p = placeTip({ x: 950, y: 750 }, null, { width: 200, height: 150 }, { width: 1000, height: 800 });
  ok(p.left === 950 - 16 - 200 && p.top === 750 - 16 - 150, JSON.stringify(p));
});
check("placement: never closer than 8 px to an edge, even when too big", () => {
  const p = placeTip({ x: 5, y: 5 }, null, { width: 2000, height: 2000 }, { width: 1000, height: 800 });
  ok(p.left === 8 && p.top === 8, JSON.stringify(p));
});
check("placement by keyboard: under the element, or above it when there is no room", () => {
  const a = { left: 50, top: 100, bottom: 130 };
  const p = placeTip(null, a, { width: 100, height: 100 }, { width: 1000, height: 800 });
  ok(p.left === 50 && p.top === 138, JSON.stringify(p));
  const b = { left: 50, top: 700, bottom: 730 };
  const q = placeTip(null, b, { width: 100, height: 100 }, { width: 1000, height: 800 });
  ok(q.top === 700 - 8 - 100, JSON.stringify(q));
});
check("the tooltip texts exist in both languages", () => {
  for (const k of ["tip.loading", "tip.failed", "adm.crafts.wiki", "adm.crafts.wikiHint"]) ok(en[k] && pt[k], k);
});

await checkAsync("the same number is fetched once; a failure is tried again", async () => {
  clearTipCache();
  let calls = 0;
  const good = () => { calls++; return Promise.resolve({ ok: true, tip: { name: "X", lines: [{ text: "X", kind: "title" }] }, icon: "https://images.verzum.to/item/1.png" }); };
  const a = await fetchTip(1, "en", IMAGES, good), b = await fetchTip(1, "en", IMAGES, good);
  ok(calls === 1 && a === b && a.name === "X" && a.lines.length === 1 && a.icon === IMAGES + "item/1.png", "cached " + calls);
  await fetchTip(1, "pt", IMAGES, good);
  ok(calls === 2, "other language " + calls);
  const other = await fetchTip(1, "en", "https://elsewhere.example/", good);
  ok(calls === 3 && other.icon === "", "another pictures address " + calls);
  let bad = 0;
  const fail = () => { bad++; return Promise.reject(new Error("offline")); };
  ok((await fetchTip(2, "en", IMAGES, fail)) === null, "failure gives null");
  await new Promise(r => setTimeout(r, 0));
  await fetchTip(2, "en", IMAGES, fail);
  ok(bad === 2, "failure not cached " + bad);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
