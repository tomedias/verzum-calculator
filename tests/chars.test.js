// Checks for the characters kept in this browser: each has its own "what you have", and prices and rules are the
// same for all. See chars.html for how to run them. fetch is replaced, so these never talk to the real database.
import { useApp } from "../src/store/useApp.js";
import { clone, defaultSettings, mergeSettings, switchChar, addChar, renameChar, removeChar, otherChars, MAX_CHARS, CHAR_NAME } from "../src/store/settings.js";
import { profileOf } from "../src/lib/compare.js";
import { clearCopy } from "../src/lib/copy.js";
import { rows, data, fresh, answerFor } from "./fixture.js";

globalThis.fetch = async url => new Response(JSON.stringify(answerFor(String(url))), { status: 200, headers: { "Content-Type": "application/json" } });

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// settings as they come back from this browser's storage
const reload = s => mergeSettings(defaultSettings(data), JSON.parse(JSON.stringify(s)), data);
const names = s => s.chars.map(c => c.name).join("|");

await check("a first visit has one character, the one in use", () => {
  const s = fresh();
  ok(s.chars.length === 1 && s.cur === 0, "chars: " + JSON.stringify(s.chars) + " cur " + s.cur);
  ok(same(Object.keys(s.chars[0]), ["name"]), "the character in use keeps its values in the settings: " + Object.keys(s.chars[0]));
});

await check("settings saved before there were characters become the first character", () => {
  const old = fresh();
  delete old.chars; delete old.cur;
  old.ext.level = 77; old.have = { Stone: 3 }; old.budget = 5e9;
  const s = reload(old);
  ok(s.chars.length === 1 && s.cur === 0, "chars: " + JSON.stringify(s.chars));
  ok(s.ext.level === 77 && s.budget === 5e9, "what was filled in is gone");
});

await check("a new character starts empty and is the one in use; the first keeps what it had", () => {
  const s = fresh();
  s.ext.level = 90; s.ext.stats.monsters = 55; s.have = { Stone: 3 }; s.budget = 7e9;
  ok(addChar(s, data, { name: "Alt" }) === true, "not added");
  ok(s.cur === 1 && names(s) === "|Alt", "cur " + s.cur + " names " + names(s));
  ok(s.ext.level === 1 && s.ext.stats.monsters === 0 && same(s.have, {}) && s.budget === 0, "the new character is not empty");
  ok(s.chars[0].ext.level === 90 && s.chars[0].budget === 7e9 && s.chars[0].have.Stone === 3, "the first character was not kept");
  ok(!("ext" in s.chars[1]), "the character in use is also kept in the list");
  switchChar(s, 0);
  ok(s.cur === 0 && s.ext.level === 90 && s.ext.stats.monsters === 55 && s.have.Stone === 3 && s.budget === 7e9, "switching back did not bring the first character");
  ok(s.chars[1].ext.level === 1 && !("ext" in s.chars[0]), "the list is wrong after switching");
});

await check("prices, rules, scroll picks and the players to compare with are the same for every character", () => {
  const s = fresh(), m = data.allm[0];
  s.prices[m] = 123; s.over[m] = 123; s.gaya = 9; s.rules.warMax = 4; s.localCfg = true;
  s.others = [{ name: "x", code: "CMP1.abc" }]; s.plans = { a: { picks: { 1: 2 } } }; s.boost.event = [true, 5];
  const shared = () => clone({ prices: s.prices, over: s.over, gaya: s.gaya, rules: s.rules, localCfg: s.localCfg, others: s.others, plans: s.plans, sel: s.sel, boost: s.boost, own: s.own, thr: s.thr });
  const before = shared();
  addChar(s, data, {});
  ok(same(shared(), before), "changed by a new character");
  switchChar(s, 0);
  ok(same(shared(), before), "changed by switching");
});

await check("the crafting recipe being worked on and the Damage tab's sorting stay when switching", () => {
  const s = fresh();
  s.ext.craft = { rows: [["Stone", 2]], yang: 5, chance: 0.5, count: 3, item: "" }; s.ext.sortBy = "damage";
  addChar(s, data, {});
  ok(same(s.ext.craft.rows, [["Stone", 2]]) && s.ext.sortBy === "damage", "lost on a new character");
  s.ext.craft.count = 9; s.ext.sortBy = "bonus";
  switchChar(s, 0);
  ok(s.ext.craft.count === 9 && s.ext.sortBy === "bonus", "the first character brought its old ones back");
});

await check("a copy starts with the same values and then goes its own way", () => {
  const s = fresh();
  s.ext.level = 90; s.ext.equip.helmet = { item: "x", lv: 3 }; s.budget = 4;
  addChar(s, data, { name: "Copy", copy: true });
  ok(s.cur === 1 && s.ext.level === 90 && s.ext.equip.helmet.lv === 3 && s.budget === 4, "the copy does not have the values");
  s.ext.level = 95;
  switchChar(s, 0);
  ok(s.ext.level === 90, "changing the copy changed the first");
});

await check("a name is trimmed and cut to " + CHAR_NAME + " letters", () => {
  const s = fresh();
  renameChar(s, 0, "   " + "a".repeat(50) + "  ");
  ok(s.chars[0].name === "a".repeat(CHAR_NAME), "name: " + s.chars[0].name);
  renameChar(s, 5, "nobody");
  ok(s.chars.length === 1, "a character that is not there was renamed");
});

await check("deleting: another one, the one in use, and never the last", () => {
  const s = fresh();
  s.ext.level = 10; renameChar(s, 0, "A");
  addChar(s, data, { name: "B" }); s.ext.level = 20;
  addChar(s, data, { name: "C" }); s.ext.level = 30;
  ok(removeChar(s, 0) === true && names(s) === "B|C" && s.cur === 1 && s.ext.level === 30, "after deleting A: " + names(s) + " cur " + s.cur + " level " + s.ext.level);
  ok(removeChar(s, 1) === true && names(s) === "B" && s.cur === 0 && s.ext.level === 20, "after deleting C in use: " + names(s) + " cur " + s.cur + " level " + s.ext.level);
  ok(!("ext" in s.chars[0]), "the character in use is also kept in the list");
  ok(removeChar(s, 0) === false && s.chars.length === 1 && s.ext.level === 20, "the last character was deleted");
  addChar(s, data, { name: "D" }); s.ext.level = 40;
  switchChar(s, 0);
  ok(removeChar(s, 0) === true && names(s) === "D" && s.cur === 0 && s.ext.level === 40, "after deleting the first in use: " + names(s) + " level " + s.ext.level);
});

await check("at most " + MAX_CHARS + " characters", () => {
  const s = fresh();
  for (let i = 1; i < MAX_CHARS; i++) ok(addChar(s, data, {}) === true, "not added: " + i);
  ok(addChar(s, data, {}) === false && s.chars.length === MAX_CHARS && s.cur === MAX_CHARS - 1, "one too many");
});

await check("every character comes back from this browser's storage", () => {
  const s = fresh();
  s.ext.level = 10; renameChar(s, 0, "A");
  addChar(s, data, { name: "B" }); s.ext.level = 20; s.ext.stats.atkMin = 100; s.ext.stats.atkMax = 200; s.budget = 3;
  const back = reload(s);
  ok(back.cur === 1 && names(back) === "A|B" && back.ext.level === 20 && back.ext.stats.attack === 150 && back.budget === 3, "the one in use: " + names(back) + " " + back.ext.level);
  ok(back.chars[0].ext.level === 10 && !("ext" in back.chars[1]), "the other one");
  switchChar(back, 0);
  ok(back.ext.level === 10 && back.chars[1].ext.level === 20 && back.chars[1].budget === 3, "after switching");
});

await check("a broken list of characters is repaired instead of trusted", () => {
  const s = fresh();
  addChar(s, data, { name: "B" });
  const raw = JSON.parse(JSON.stringify(s));
  raw.chars[0] = { name: 5, ext: { level: 9999, stats: { monsters: "many" }, equip: { helmet: { item: "no such item", lv: 3 } } }, have: { x: -2 }, budget: "lots" };
  raw.chars.push(null, "text");
  const back = mergeSettings(defaultSettings(data), raw, data);
  ok(back.chars.length === 2 && back.cur === 1, "chars " + back.chars.length + " cur " + back.cur);
  ok(back.chars[0].name === "" && back.chars[1].name === "B", "names: " + names(back));
  const c = back.chars[0];
  ok(c.ext.level === 1 && c.ext.stats.monsters === 0 && c.ext.equip.helmet.item === "" && same(c.have, {}) && c.budget === 0, "not cleaned: " + JSON.stringify([c.ext.level, c.ext.stats.monsters, c.ext.equip.helmet, c.have, c.budget]));
  // a character in use that is not in the list: the first is then the one in use, with the settings' own values
  raw.cur = 7;
  const lost = mergeSettings(defaultSettings(data), raw, data);
  ok(lost.cur === 0 && !("ext" in lost.chars[0]) && lost.chars[1].ext.level === 1, "cur " + lost.cur);
  for (const bad of [undefined, "x", [], [null], {}]) {
    const b = mergeSettings(defaultSettings(data), { ...JSON.parse(JSON.stringify(fresh())), chars: bad }, data);
    ok(b.chars.length === 1 && b.cur === 0 && b.chars[0].name === "", "chars " + JSON.stringify(bad) + " gave " + JSON.stringify(b.chars));
  }
});

await check("the characters not in use are listed for the Compare tab, with what they have", () => {
  const s = fresh();
  s.ext.level = 10; renameChar(s, 0, "A");
  addChar(s, data, { name: "B" }); s.ext.level = 20;
  addChar(s, data, {}); s.ext.level = 30;
  const list = otherChars(s);
  ok(same(list.map(c => [c.index, c.name]), [[0, "A"], [1, "B"]]), "list: " + JSON.stringify(list.map(c => [c.index, c.name])));
  ok(profileOf(list[1].ext, data).level === 20 && profileOf(s.ext, data).level === 30, "levels");
});

// ----- on the page
const S = () => useApp.getState();
const stored = () => JSON.parse(localStorage.getItem("vz-calc-v1"));
S().adopt(rows);
S().resetSettings();

await check("the page's actions: add, rename, switch and delete, kept in this browser as they happen", () => {
  S().update(s => { s.ext.level = 50; });
  S().addChar({ name: "Alt" });
  ok(S().settings.cur === 1 && S().settings.ext.level === 1, "not added");
  S().renameChar(0, "Main");
  ok(names(stored()) === "Main|Alt" && stored().cur === 1 && stored().chars[0].ext.level === 50, "storage after adding: " + names(stored()));
  S().switchChar(0);
  ok(S().settings.ext.level === 50 && stored().cur === 0, "not switched");
  S().removeChar(1);
  ok(names(S().settings) === "Main" && names(stored()) === "Main", "not deleted");
});

await check("a price changed while on one character is there on the other", () => {
  S().resetSettings();
  const m = data.allm[0];
  S().addChar({});
  S().setPrice(m, 321);
  S().switchChar(0);
  ok(S().settings.prices[m] === 321 && S().settings.over[m] === 321, "price lost");
});

await check("loading the shared data again keeps every character", async () => {
  S().resetSettings();
  S().update(s => { s.ext.level = 60; });
  S().addChar({ name: "Alt" });
  S().update(s => { s.ext.level = 70; });
  useApp.setState(s => ({ db: { ...s.db, on: true, status: "ok" } }));
  await S().loadShared();
  ok(S().settings.cur === 1 && S().settings.ext.level === 70 && S().settings.chars[0].ext.level === 60, "characters changed by a load");
});

await check("restoring a settings file brings its characters; a reset leaves one", () => {
  S().resetSettings();
  S().addChar({ name: "Alt" });
  S().update(s => { s.ext.level = 33; });
  const file = JSON.parse(JSON.stringify(S().settings));
  S().resetSettings();
  ok(S().settings.chars.length === 1 && S().settings.ext.level === 1, "reset left characters");
  ok(S().loadSettings(file) === true && names(S().settings) === "|Alt" && S().settings.cur === 1 && S().settings.ext.level === 33, "file not restored");
});

// Two tabs of the page each hold the settings: without this, the one that saves last would drop a character the
// other had just added.
await check("settings saved by another tab of the page are taken over, characters included", () => {
  S().resetSettings();
  const KEY = "vz-calc-v1", other = JSON.parse(JSON.stringify(S().settings)), kept = localStorage.getItem(KEY);
  addChar(other, data, { name: "From the other tab" }); other.ext.level = 44;
  const tell = (key, newValue) => window.dispatchEvent(new StorageEvent("storage", { key, newValue }));
  tell(KEY, JSON.stringify(other));
  ok(names(S().settings) === "|From the other tab" && S().settings.cur === 1 && S().settings.ext.level === 44, "not taken over: " + names(S().settings));
  ok(localStorage.getItem(KEY) === kept, "what the other tab saved was written again");
  const now = S().settings;
  tell(KEY, "not settings"); tell(KEY, null); tell("another-key", JSON.stringify(fresh()));
  ok(S().settings === now, "changed by something that is not saved settings");
});

S().resetSettings();
await clearCopy();   // loading the shared data saved one

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
