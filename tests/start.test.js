// Checks for how the page starts: from the copy kept in this browser, from the database, from both, or from neither.
// See start.html for how to run them. fetch is replaced, so these never talk to the real database; the copy is this
// browser's real one, and is removed at the end.
import { useApp } from "../src/store/useApp.js";
import { useAdmin } from "../src/store/admin.js";
import { readCopy, writeCopy, clearCopy } from "../src/lib/copy.js";
import { rows, answerFor } from "./fixture.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const S = () => useApp.getState();
const KEY = "vz-calc-v1", LANG = "vz-lang", DRAFT = "vz-admin-draft", SESSION = "vz-db-session", OLD = "2026-12-01T00:00:00.000Z";
const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));

// ----- the stand-in database
let served = rows, failing = false, failingTable = null, failingColumn = null, gate = null, open = null;
const serve = other => { served = other; };
const fail = on => { failing = on; };
const failTable = name => { failingTable = name; };   // only this table's requests fail
const failColumn = name => { failingColumn = name; };   // only requests that ask for this column fail
const hold = () => { gate = new Promise(r => { open = r; }); };
const release = () => { if (open) open(); gate = open = null; };
globalThis.fetch = async url => {
  if (gate) await gate;
  if (failing) throw new TypeError("Failed to fetch");
  if (failingTable && String(url).includes("/rest/v1/" + failingTable + "?")) return new Response("{}", { status: 500 });
  if (failingColumn && String(url).includes(failingColumn)) return new Response("{}", { status: 400 });
  return new Response(JSON.stringify(answerFor(String(url), served)), { status: 200, headers: { "Content-Type": "application/json" } });
};
const withSetting = (key, change) => ({ ...rows, settings: rows.settings.map(r => (r.key === key ? { ...r, value: change(r.value) } : r)) });

// Runs fn with another IndexedDB in place of the browser's.
async function withIndexedDB(value, fn) {
  const real = globalThis.indexedDB;
  Object.defineProperty(globalThis, "indexedDB", { value, configurable: true });
  try { await fn(); } finally { Object.defineProperty(globalThis, "indexedDB", { value: real, configurable: true }); }
}
const neverAnswers = { open: () => ({}) };
// The browser's own, answering `ms` later.
function slow(ms) {
  const real = globalThis.indexedDB;
  return { open(...args) {
    const request = {};
    setTimeout(() => {
      const r = real.open(...args);
      r.onupgradeneeded = () => { request.result = r.result; request.onupgradeneeded(); };
      r.onsuccess = () => { request.result = r.result; request.onsuccess(); };
      r.onerror = () => request.onerror();
    }, ms);
    return request;
  } };
}

// What the page logs is kept here: a check that expects a message asks for it with logged(), and any other one fails it.
let messages = [];
console.error = (...args) => { messages.push(args.map(String).join(" ")); };
function logged(...parts) {
  const found = messages; messages = [];
  ok(found.length === 1 && parts.every(p => found[0].includes(p)), "logged: " + JSON.stringify(found));
}

// The copy is saved without the page waiting for it.
async function copySaved() {
  for (let i = 0; i < 40; i++) { const c = await readCopy(); if (c) return c; await wait(50); }
  return null;
}
const blank = () => useApp.setState(s => ({ boot: "starting", data: null, settings: null, rows: null, missing: [], db: { ...s.db, status: "loading", dataAt: null, note: null, session: null } }));   // session: never this browser's own sign-in

const langBefore = localStorage.getItem(LANG), sessionBefore = localStorage.getItem(SESSION);
const check = async (name, fn) => {
  release(); fail(false); failTable(null); failColumn(null); serve(rows); messages = [];
  await clearCopy(); localStorage.removeItem(KEY); S().setLang("en"); blank();
  try { await fn(); ok(!messages.length, "logged: " + messages.join()); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

await check("first visit: ready once the database answers, and a copy is saved", async () => {
  await S().start();
  ok(S().boot === "ready" && S().db.status === "ok" && S().data.items.length >= 151, S().boot);
  const c = await copySaved(); ok(c && c.v === 1 && c.items.length === S().rows.items.length && c.at === S().db.dataAt, "copy");
});
await check("with a copy the page is ready before the database answers", async () => {
  await writeCopy({ v: 1, at: "2026-12-01T00:00:00.000Z", ...rows }); hold();
  const p = S().start(); await wait();
  ok(S().boot === "ready" && S().db.dataAt === "2026-12-01T00:00:00.000Z", S().boot);
  release(); await p; ok(S().db.status === "ok" && S().db.dataAt > "2026-12-01T00:00:00.000Z", "refreshed");
});
await check("with a copy and no database the page works and says so", async () => {
  await writeCopy({ v: 1, at: "2026-12-01T00:00:00.000Z", ...rows }); fail(true);
  await S().start();
  ok(S().boot === "ready" && S().db.status === "error" && S().db.dataAt === "2026-12-01T00:00:00.000Z", S().boot + " " + S().db.status);
});
await check("no copy and no database: unreachable, and a retry recovers", async () => {
  fail(true); await S().start(); ok(S().boot === "unreachable" && S().data === null, S().boot);
  fail(false); await S().start(); ok(S().boot === "ready", S().boot);
});
await check("a database without the site row is not set up", async () => {
  serve({ ...rows, settings: rows.settings.filter(r => r.key !== "site") }); await S().start();
  ok(S().boot === "notSetUp" && S().missing.includes("site"), S().boot + " " + S().missing);
  logged("database", "site");
});
await check("a copy missing a required row is ignored", async () => {
  await writeCopy({ v: 1, at: "x", ...rows, settings: rows.settings.filter(r => r.key !== "icons") }); fail(true);
  await S().start(); ok(S().boot === "unreachable", S().boot);
  logged("copy", "icons");
});
await check("saved settings are read once and not overwritten while starting", async () => {
  localStorage.setItem("vz-calc-v1", JSON.stringify({ prices: {}, budget: 123 })); hold();
  const p = S().start(); await wait();
  ok(JSON.parse(localStorage.getItem("vz-calc-v1")).budget === 123, "overwritten");
  release(); await p; ok(S().settings.budget === 123, "budget " + S().settings.budget);
});
await check("a refresh keeps local prices and rules", async () => {
  await S().start(); const m = S().data.allm[0];
  S().setPrice(m, 4242); S().setRule("warMax", 7); await S().loadShared();
  ok(S().settings.prices[m] === 4242 && S().settings.over[m] === 4242 && S().settings.rules.warMax === 7, "lost");
});
await check("starts without IndexedDB", async () => {
  const real = globalThis.indexedDB; Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true });
  try { await S().start(); ok(S().boot === "ready", S().boot); } finally { Object.defineProperty(globalThis, "indexedDB", { value: real, configurable: true }); }
});
await check("a database that breaks later leaves the page as it is", async () => {
  await S().start(); const n = S().data.items.length; serve({ ...rows, items: [] }); await S().loadShared();
  ok(S().boot === "ready" && S().data.items.length === n && S().db.status === "error", S().boot);
  logged("database", "items");
});

// ----- the copy and the database are asked at the same time
await check("a browser storage that never answers does not delay the page", () => withIndexedDB(neverAnswers, async () => {
  const p = S().start(); await wait();
  ok(S().boot === "ready" && S().db.status === "ok", S().boot);
  await p;
}));
await check("a failed fetch does not show the failure screen while the copy is still being read", () => withIndexedDB(neverAnswers, async () => {
  fail(true); const p = S().start(); await wait();
  ok(S().boot === "starting", "too early: " + S().boot);
  await p; ok(S().boot === "unreachable" && S().db.status === "error", S().boot);
}));
await check("a copy that arrives after a failed fetch is still used", async () => {
  await writeCopy({ v: 1, at: OLD, ...rows });
  await withIndexedDB(slow(400), async () => {
    fail(true); const p = S().start(); await wait(150);
    ok(S().boot === "starting", "too early: " + S().boot);
    await p; ok(S().boot === "ready" && S().db.status === "error" && S().db.dataAt === OLD, S().boot + " " + S().db.dataAt);
  });
});
await check("a copy that arrives after the database's answer is ignored", async () => {
  await writeCopy({ v: 1, at: OLD, ...rows, items: rows.items.slice(0, 5) });
  await withIndexedDB(slow(500), async () => {
    await S().start();
    ok(S().db.status === "ok" && S().db.dataAt > OLD && S().data.items.length === rows.items.length, S().db.dataAt + " " + S().data.items.length);
    // the new copy is written through the slow storage too: let it land, or it would turn up in the next check
    for (let i = 0; i < 40 && (await readCopy()).at === OLD; i++) await wait(50);
  });
});
await check("a retry goes back to starting first", async () => {
  fail(true); await S().start(); fail(false); hold();
  const p = S().start(); ok(S().boot === "starting" && S().missing.length === 0, S().boot);
  release(); await p; ok(S().boot === "ready", S().boot);
});

// ----- malformed rows
const broken = { ...rows, items: rows.items.map((r, i) => (i === 3 ? { ...r, data: null } : r)) };
await check("rows that cannot be built are not set up, and do not break a ready page", async () => {
  serve(broken); await S().start();
  ok(S().boot === "notSetUp" && S().missing.join() === "data" && S().data === null, S().boot + " " + S().missing);
  logged("database", "TypeError");
  await wait(); ok(await readCopy() === null, "a copy of them was saved");
  serve(rows); await S().start(); const n = S().data.items.length, at = S().db.dataAt;
  await copySaved(); serve(broken); await S().loadShared();
  ok(S().boot === "ready" && S().data.items.length === n && S().db.status === "error" && S().db.dataAt === at, S().boot + " " + S().db.status);
  logged("database", "TypeError");
  await wait(); ok((await readCopy()).items[3].data !== null, "the good copy was replaced");
});
await check("a copy that cannot be built is ignored", async () => {
  for (const bad of [{ v: 1, at: OLD, ...broken }, { v: 1, at: OLD }, { v: 2, at: OLD, ...rows }]) {
    await writeCopy(bad); fail(true); blank(); await S().start();
    ok(S().boot === "unreachable" && S().data === null, S().boot);
    if (bad.v === 1) logged("copy", "TypeError"); else ok(!messages.length, "a copy of another version is no error");
  }
});

// ----- what the visitor chose
await check("the language moves only when the site does not offer it", async () => {
  S().setLang("pt"); serve(withSetting("site", v => ({ ...v, languages: ["en", "pt"] }))); await S().start();
  ok(S().lang === "pt", "offered, but " + S().lang);
  blank(); await clearCopy(); serve(withSetting("site", v => ({ ...v, languages: ["en"] }))); await S().start();
  ok(S().lang === "en", "not offered, but " + S().lang);
});
await check("a language the copy lacks comes back when the database offers it", async () => {
  S().setLang("pt"); await writeCopy({ v: 1, at: OLD, ...withSetting("site", v => ({ ...v, languages: ["en"] })) }); hold();
  const p = S().start(); await wait(); ok(S().boot === "ready" && S().lang === "en", "from the copy: " + S().lang);
  release(); await p; ok(S().lang === "pt", "from the database: " + S().lang);
});

// An outdated copy: it lacks the item the visitor has selected and the helmet they wear.
const helmet = rows.items.find(r => r.data.cat === "Helmet").name, item = rows.items.filter(r => r.data.cat === "Shield").pop().name;
const picks = { 3: 2, 5: 4 };
const saved = () => JSON.parse(localStorage.getItem(KEY));
async function startOutdated() {
  localStorage.setItem(KEY, JSON.stringify({ prices: {}, sel: { item, frm: 2, to: 6, evo: 0 }, plans: { [item]: { picks } }, ext: { equip: { helmet: { item: helmet, lv: 3 } } } }));
  await writeCopy({ v: 1, at: OLD, ...rows, items: rows.items.filter(r => r.name !== item && r.name !== helmet) }); hold();
  const p = S().start(); await wait();
  ok(S().boot === "ready" && S().db.dataAt === OLD && S().settings.sel.item !== item, "not from the copy: " + S().boot);
  ok(saved().sel.item === item && saved().ext.equip.helmet.item === helmet, "saved settings overwritten");
  return { done: p };   // wrapped, or awaiting this would wait for the database
}
await check("an outdated copy does not cost the visitor a saved choice", async () => {
  const { done } = await startOutdated();
  release(); await done;
  for (const s of [S().settings, saved()]) {
    ok(s.sel.item === item && s.sel.frm === 2 && s.sel.to === 6, "selection " + JSON.stringify(s.sel));
    ok(s.ext.equip.helmet.item === helmet && s.ext.equip.helmet.lv === 3, "helmet " + JSON.stringify(s.ext.equip.helmet));
    ok(JSON.stringify(s.plans[item].picks) === JSON.stringify(picks), "picks " + JSON.stringify(s.plans[item]));
  }
});
await check("a change made on an outdated copy is kept and saved", async () => {
  const { done } = await startOutdated();
  const m = S().data.allm[0]; S().setPrice(m, 4242);
  ok(saved().prices[m] === 4242, "not saved at once");
  release(); await done;
  ok(S().db.status === "ok" && S().settings.prices[m] === 4242 && saved().prices[m] === 4242 && saved().over[m] === 4242, "lost");
  S().setPrice(m, 4343); ok(saved().prices[m] === 4343, "later changes are not saved");
});
await check("a load without the guarantee numbers leaves the saved copy as it is", async () => {
  await S().start(); const before = await copySaved(); ok(before.pity.length === rows.pity.length, "no good copy");
  failTable("vz_pity"); await S().loadShared(); await wait();
  ok(S().db.status === "ok", S().db.status);
  const c = await readCopy(); ok(c.pity.length === rows.pity.length && c.at === before.at, "copy now has " + c.pity.length);
});
await check("a load without guarantee numbers says so", async () => {
  failTable("vz_pity"); await S().start();
  ok(S().db.status === "ok" && S().db.noPity === true, "after a load without them: " + S().db.noPity);
  failTable(null); await S().loadShared();
  ok(S().db.status === "ok" && S().db.noPity === false, "after a normal load: " + S().db.noPity);
});
await check("a load whose prices lack their dates says so and leaves the saved copy as it is", async () => {
  for (const column of ["by_editor", "updated_at"]) {
    failColumn(null); await clearCopy(); await S().start();
    ok(S().db.status === "ok" && S().db.noPriceDates === false, column + ", a normal load: " + S().db.noPriceDates);
    const before = await copySaved();
    failColumn(column); await S().loadShared(); await wait();
    ok(S().boot === "ready" && S().db.status === "ok" && S().db.noPriceDates === true, column + ", a load without: " + S().db.noPriceDates);
    const c = await readCopy(); ok(c.at === before.at && c.prices[0].updated_at, "the copy was replaced");
  }
});
await check("the start ends even when IndexedDB cannot be named and the database is away", async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { get() { throw new Error("denied"); }, configurable: true });
  try { fail(true); await S().start(); ok(S().boot === "unreachable", S().boot); }
  finally { if (real) Object.defineProperty(globalThis, "indexedDB", real); else delete globalThis.indexedDB; }
});
await check("the stand-in database refuses a request for every column or for editors' emails", async () => {
  for (const q of ["select=*", "select=%2A", "select=name,updated_by"]) {
    let refused = false; try { await fetch("https://x.example/rest/v1/vz_prices?" + q); } catch (e) { refused = true; }
    ok(refused, q);
  }
});
await check("a price and a rule changed without the database survive a reload without it, and its return", async () => {
  await writeCopy({ v: 1, at: OLD, ...rows }); fail(true); await S().start();
  const m = S().data.allm[0]; S().setPrice(m, 4242); S().setRule("warMax", 7);
  const kept = () => S().settings.prices[m] === 4242 && S().settings.rules.warMax === 7;
  blank(); await S().start(); ok(S().boot === "ready" && kept(), "lost on reload");
  fail(false); await S().loadShared(); ok(S().db.status === "ok" && kept(), "lost when the database answered");
});
await check("an admin's draft is left alone while starting, and still there afterwards", async () => {
  const before = localStorage.getItem(DRAFT), draft = { items: {}, pity: {}, rules: { rules: { warMax: 9 }, thr: 0.4 } };
  try {
    useAdmin.setState({ draft, past: [], future: [] });
    const saved = localStorage.getItem(DRAFT); ok(saved && saved.includes("warMax"), "not saved");
    useApp.setState({ published: null }); hold(); const p = S().start(); await wait(50);
    useAdmin.getState().edit("rules", r => { r.thr = 1; }); useAdmin.getState().undo(); await useAdmin.getState().publish();
    ok(localStorage.getItem(DRAFT) === saved && useAdmin.getState().draft === draft, "changed while starting");
    release(); await p;
    ok(S().published && localStorage.getItem(DRAFT) === saved && useAdmin.getState().draft === draft, "changed by the start");
  } finally { if (before === null) localStorage.removeItem(DRAFT); else localStorage.setItem(DRAFT, before); }
});
await check("the start texts exist in both languages", () => {
  for (const k of ["start.loading", "start.unreachable", "start.notSetUp", "db.unreachable", "prices.age.copy"]) ok(en[k] && pt[k], k);
  for (const d of [en, pt]) ok(d["db.unreachable"].includes("{date}") && d["prices.age.copy"].includes("{date}"), "no date");
});

await check("this browser's own sign-in is never touched", () => ok(localStorage.getItem(SESSION) === sessionBefore, "changed"));

// leave this browser as it was
release();
await clearCopy();
localStorage.removeItem(KEY);
if (langBefore === null) localStorage.removeItem(LANG); else localStorage.setItem(LANG, langBefore);

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
document.getElementById("out").textContent = results.join("\n") + "\n\n" + summary;
