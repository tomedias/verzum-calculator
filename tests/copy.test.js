// Checks for the copy of the database rows kept in the browser (lib/copy.js). See copy.html for how to run them.
// These use this browser's real IndexedDB, and fakes for the ways it can fail.
import { readCopy, writeCopy, clearCopy } from "../src/lib/copy.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

await check("nothing saved reads as null", async () => { await clearCopy(); ok(await readCopy() === null, "not null"); });
await check("what is written is read back", async () => {
  ok(await writeCopy({ v: 1, at: "2026-12-21T10:00:00.000Z", prices: [{ name: "A", price: 1 }] }) === true, "write");
  ok((await readCopy()).prices[0].price === 1, "read");
});
await check("a second write replaces the first", async () => { await writeCopy({ v: 1, at: "x" }); ok((await readCopy()).at === "x", "at"); });
await check("copy helpers never throw", async () => {
  // passing undefined picks the default, the real one, so that case needs the browser's own to be gone for a moment
  const real = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { value: undefined, configurable: true });
  try {
    for (const idb of [undefined, { open() { throw new Error("blocked"); } }, { open() { const r = {}; setTimeout(() => r.onerror && r.onerror(), 0); return r; } }]) {
      ok(await readCopy(idb) === null && await writeCopy({ v: 1 }, idb) === false, "broken IndexedDB");
      await clearCopy(idb);
    }
  } finally {
    if (real) Object.defineProperty(globalThis, "indexedDB", real); else delete globalThis.indexedDB;
  }
});
await check("a browser whose IndexedDB cannot even be named reads as empty", async () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { get() { throw new Error("denied"); }, configurable: true });
  try {
    ok(await readCopy() === null, "read"); ok(await writeCopy({}) === false, "write"); await clearCopy();
  } finally {
    if (real) Object.defineProperty(globalThis, "indexedDB", real); else delete globalThis.indexedDB;
  }
});
await check("a helper settles even if IndexedDB never answers", async () => {
  const idb = { open: () => ({}) };
  const late = new Promise(r => setTimeout(r, 3500, "late"));
  const got = await Promise.race([Promise.all([readCopy(idb), writeCopy({ v: 1 }, idb)]), late]);
  ok(got !== "late", "still waiting after 3.5 seconds");
  ok(got[0] === null && got[1] === false, "got " + JSON.stringify(got));
});
// leave nothing behind in this browser
await clearCopy();

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
