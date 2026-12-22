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
const KEY = "vz-calc-v1", LANG = "vz-lang", DRAFT = "vz-admin-draft", OLD = "2026-12-01T00:00:00.000Z";
const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));

// ----- the stand-in database
let served = rows, failing = false, gate = null, open = null;
const serve = other => { served = other; };
const fail = on => { failing = on; };
const hold = () => { gate = new Promise(r => { open = r; }); };
const release = () => { if (open) open(); gate = open = null; };
globalThis.fetch = async url => {
  if (gate) await gate;
  if (failing) throw new TypeError("Failed to fetch");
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

// The copy is saved without the page waiting for it.
async function copySaved() {
  for (let i = 0; i < 40; i++) { const c = await readCopy(); if (c) return c; await wait(50); }
  return null;
}
const blank = () => useApp.setState(s => ({ boot: "starting", data: null, settings: null, rows: null, missing: [], db: { ...s.db, status: "loading", dataAt: null, note: null } }));

const langBefore = localStorage.getItem(LANG);
const check = async (name, fn) => {
  release(); fail(false); serve(rows);
  await clearCopy(); localStorage.removeItem(KEY); S().setLang("en"); blank();
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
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
});
await check("a copy missing a required row is ignored", async () => {
  await writeCopy({ v: 1, at: "x", ...rows, settings: rows.settings.filter(r => r.key !== "icons") }); fail(true);
  await S().start(); ok(S().boot === "unreachable", S().boot);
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
  await wait(); ok(await readCopy() === null, "a copy of them was saved");
  serve(rows); await S().start(); const n = S().data.items.length, at = S().db.dataAt;
  await copySaved(); serve(broken); await S().loadShared();
  ok(S().boot === "ready" && S().data.items.length === n && S().db.status === "error" && S().db.dataAt === at, S().boot + " " + S().db.status);
  await wait(); ok((await readCopy()).items[3].data !== null, "the good copy was replaced");
});
await check("a copy that cannot be built is ignored", async () => {
  for (const bad of [{ v: 1, at: OLD, ...broken }, { v: 1, at: OLD }, { v: 2, at: OLD, ...rows }]) {
    await writeCopy(bad); fail(true); blank(); await S().start();
    ok(S().boot === "unreachable" && S().data === null, S().boot);
  }
});

// ----- what the visitor chose
await check("the language moves only when the site does not offer it", async () => {
  S().setLang("pt"); serve(withSetting("site", v => ({ ...v, languages: ["en", "pt"] }))); await S().start();
  ok(S().lang === "pt", "offered, but " + S().lang);
  blank(); await clearCopy(); serve(withSetting("site", v => ({ ...v, languages: ["en"] }))); await S().start();
  ok(S().lang === "en", "not offered, but " + S().lang);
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

// leave this browser as it was
release();
await clearCopy();
localStorage.removeItem(KEY);
if (langBefore === null) localStorage.removeItem(LANG); else localStorage.setItem(LANG, langBefore);

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
document.getElementById("out").textContent = results.join("\n") + "\n\n" + summary;
