// Checks for the wiki tooltip helpers. No test library: open tests/wikitip.html through a static server (see index.html).
import { vnumFor, tipUrl, fetchTip, clearTipCache, cleanLines, placeTip } from "../src/lib/wikiTip.js";
import { initialData } from "../src/store/settings.js";
import { vnums } from "../src/data/vnums.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const checkAsync = async (name, fn) => { try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };
const { byName } = initialData();

check("equipment: the wiki number is the id plus the upgrade level", () => {
  ok(vnumFor("Monk plate armour", 0, byName) === 11200, "+0 " + vnumFor("Monk plate armour", 0, byName));
  ok(vnumFor("Monk plate armour", 7, byName) === 11207, "+7 " + vnumFor("Monk plate armour", 7, byName));
});
check("a level past the item's max is held at the max; a missing level is +0", () => {
  ok(vnumFor("Monk plate armour", 15, byName) === 11209, "past max");
  ok(vnumFor("Monk plate armour", undefined, byName) === 11200, "no level");
});
check("materials and scrolls come from vnums.js", () => {
  ok(vnumFor("Emerald Gemstone", 0, byName) === 100041, "emerald " + vnumFor("Emerald Gemstone", 0, byName));
  ok(vnumFor("Blessing Scroll", 0, byName) === vnums["Blessing Scroll"] && vnums["Blessing Scroll"] > 0, "blessing");
  ok(vnumFor("Blessing scroll", 0, byName) === vnums["Blessing Scroll"], "other spelling");
});
check("every upgrade material and scroll has a wiki number", () => {
  const d = initialData(), miss = d.allm.slice(0, 24).filter(n => !vnumFor(n, 0, d.byName));
  ok(!miss.length, "missing: " + miss.join(", "));
});
check("an unknown name, or a tool with no id, has none", () => {
  ok(vnumFor("Nothing like this", 0, byName) === 0, "unknown");
  ok(vnumFor("Fishing pole", 3, byName) === 0, "tool");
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
  ]);
  ok(l.length === 4, "count " + l.length);
  ok(l[0].title && l[0].color === "#F2E7C1", "title " + JSON.stringify(l[0]));
  ok(l[1].gap && !l[1].title && l[1].color === "#C2C2C2", "gap " + JSON.stringify(l[1]));
  ok(l[2].color === "" && l[2].text === "Strength +14", "bad colour " + JSON.stringify(l[2]));
  ok(l[3].bar, "bar");
  ok(cleanLines("nope").length === 0, "not a list");
});
check("coloured pieces and small icons in a line", () => {
  const l = cleanLines([{ kind: "x", runs: [{ text: "Red", color: "ff0000" }, { icon: 50634 }, { icon: "../evil" }] }], "https://images.verzum.to/item/{vnum}.png");
  ok(l.length === 1 && l[0].runs.length === 2, JSON.stringify(l));
  ok(l[0].runs[0].color === "#ff0000" && l[0].runs[1].img === "https://images.verzum.to/item/50634.png", JSON.stringify(l[0].runs));
  ok(cleanLines([{ runs: [{ icon: 1 }] }], "https://elsewhere.example/{vnum}.png").length === 0, "foreign picture address kept");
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
  const a = await fetchTip(1, "en", good), b = await fetchTip(1, "en", good);
  ok(calls === 1 && a === b && a.name === "X" && a.lines.length === 1, "cached " + calls);
  await fetchTip(1, "pt", good);
  ok(calls === 2, "other language " + calls);
  let bad = 0;
  const fail = () => { bad++; return Promise.reject(new Error("offline")); };
  ok((await fetchTip(2, "en", fail)) === null, "failure gives null");
  await new Promise(r => setTimeout(r, 0));
  await fetchTip(2, "en", fail);
  ok(bad === 2, "failure not cached " + bad);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
