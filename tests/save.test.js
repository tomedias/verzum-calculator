// Checks that only prices reach the shared database, and only when an editor presses "Save prices to database". See save.html for how to run them.
// fetch is replaced, so these never talk to the real database.
import { useApp } from "../src/store/useApp.js";
import { clearCopy } from "../src/lib/copy.js";
import { rows, answerFor } from "./fixture.js";

const results = [];
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), method: opts.method || "GET", body: opts.body });
  if (failNext && (opts.method || "GET") !== "GET") { failNext = false; return new Response('{"message":"no"}', { status: 403, headers: { "Content-Type": "application/json" } }); }
  if (isEditor && String(url).endsWith("/rpc/vz_is_editor")) return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
  return new Response(JSON.stringify(answerFor(String(url))), { status: 200, headers: { "Content-Type": "application/json" } });
};
// a POST to /rpc/ only asks a question (is this user an editor?), so it is not a write
const writes = () => calls.filter(c => c.method !== "GET" && !c.url.includes("/rest/v1/rpc/"));
const tables = () => writes().map(c => c.url.split("/rest/v1/")[1].split("?")[0]);
let failNext = false, isEditor = false;   // isEditor: what the database says about the signed-in user
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const wait = () => new Promise(r => setTimeout(r, 20));
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

const session = { access_token: "x", refresh_token: "y", expires_at: Date.now() + 3600000, email: "admin@example.com" };
const S = () => useApp.getState();
function reset(db) {
  calls.length = 0;
  S().resetSettings();
  useApp.setState(s => ({ db: { ...s.db, on: true, status: "ok", session, editor: false, saving: false, note: null, ...db } }));
}
S().adopt(rows);   // the store starts empty
const anyPrice = () => S().data.allm[0];

await check("an editor's price change stays in this browser until saved", async () => {
  reset({ editor: true });
  S().setPrice(anyPrice(), 123);
  await wait();
  ok(writes().length === 0, "database was written: " + JSON.stringify(writes()));
  ok(S().settings.over[anyPrice()] === 123, "price not kept as a local change");
  ok(S().settings.prices[anyPrice()] === 123, "price not shown");
});

await check("saving sends the changed prices (Gaya included), then they are no longer local", async () => {
  reset({ editor: true });
  S().setPrice(anyPrice(), 456);
  S().setPrice("Gaya", 77);
  await S().savePrices();
  ok(tables().length === 1 && tables()[0] === "vz_prices", "wrong tables written: " + tables());
  const body = JSON.parse(writes()[0].body);
  ok(body.length === 2, "wrong number of rows: " + JSON.stringify(body));
  ok(body.some(r => r.name === anyPrice() && r.price === 456), "price row wrong: " + JSON.stringify(body));
  ok(body.some(r => r.name.startsWith("Gaya") && r.price === 77), "Gaya row wrong: " + JSON.stringify(body));
  ok(Object.keys(S().settings.over).length === 0, "prices still marked as local");
});

await check("rules and recipes are never saved, even by an editor", async () => {
  reset({ editor: true });
  S().setRule("warMax", 4);
  S().setPrice(anyPrice(), 5);
  await S().savePrices();
  ok(!tables().includes("vz_settings"), "rules were saved: " + tables());
  ok(S().settings.localCfg === true, "rule change not kept in this browser");
});

await check("nothing to save means nothing is sent", async () => {
  reset({ editor: true });
  await S().savePrices();
  ok(writes().length === 0, "database was written");
});

await check("someone who is not an editor cannot save", async () => {
  reset({ editor: false });
  S().setPrice(anyPrice(), 9);
  await S().savePrices();
  ok(writes().length === 0, "database was written");
  ok(S().settings.over[anyPrice()] === 9, "local change lost");
});

await check("a failed save keeps the prices in this browser", async () => {
  reset({ editor: true });
  S().setPrice(anyPrice(), 11);
  failNext = true;
  await S().savePrices();
  ok(S().settings.over[anyPrice()] === 11, "local change lost");
  ok(S().db.note && S().db.note.bad && S().db.note.where === "prices", "no error shown on the Prices tab");
  ok(S().db.saving === false, "still saving");
});

await check("reset drops the local prices and writes nothing", async () => {
  reset({ editor: true });
  S().setPrice(anyPrice(), 13);
  await S().resetPrices();
  ok(writes().length === 0, "database was written");
  ok(Object.keys(S().settings.over).length === 0, "local prices kept");
});

await check("opening the page and loading the shared data write nothing, even for an editor", async () => {
  reset({ editor: true });
  isEditor = true;
  await S().start();
  await S().loadShared();
  isEditor = false;
  ok(S().db.editor, "not an editor");
  ok(S().db.status === "ok" && calls.length > 0, "not loaded");
  ok(writes().length === 0, "database was written: " + tables());
});

await clearCopy();   // loading the shared data saved one

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
