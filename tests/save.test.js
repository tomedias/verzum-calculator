// Checks that nothing reaches the shared database until an editor presses "Save to database". See save.html for how to run them.
// fetch is replaced, so these never talk to the real database.
import { useApp } from "../src/store/useApp.js";

const results = [];
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), method: opts.method || "GET", body: opts.body });
  if (failNext && (opts.method || "GET") !== "GET") { failNext = false; return new Response('{"message":"no"}', { status: 403, headers: { "Content-Type": "application/json" } }); }
  // a delete answers with the removed row, so it counts as done
  if (opts.method === "DELETE") return new Response('[{}]', { status: 200, headers: { "Content-Type": "application/json" } });
  return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
};
const writes = () => calls.filter(c => c.method !== "GET");
const tables = () => writes().map(c => c.url.split("/rest/v1/")[1].split("?")[0]);
let failNext = false;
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
  useApp.setState(s => ({ db: { ...s.db, on: true, status: "ok", empty: false, session, editor: false, admin: false, saving: false, note: null, ...db } }));
}
const anyPrice = () => S().data.allm[0];
const item = () => S().data.items[0].n;

await check("an editor's price change stays in this browser", async () => {
  reset({ editor: true, admin: true });
  S().setPrice(anyPrice(), 123);
  await wait();
  ok(writes().length === 0, "database was written: " + JSON.stringify(writes()));
  ok(S().settings.over[anyPrice()] === 123, "price not kept as a local change");
  ok(S().settings.prices[anyPrice()] === 123, "price not shown");
});

await check("an editor's rule change stays in this browser", async () => {
  reset({ editor: true, admin: true });
  S().setRule("warMax", 5);
  await wait();
  ok(writes().length === 0, "database was written");
  ok(S().settings.localCfg === true, "not marked as a local change");
});

await check("an admin's guarantee number stays in this browser", async () => {
  reset({ editor: true, admin: true });
  S().savePity(item(), 6, 3);
  await wait();
  ok(writes().length === 0, "database was written");
  ok(S().settings.overPity[item()][6] === 3, "number not kept as a local change");
  ok(!(S().data.pity[item()] || {})[6], "shared number was changed");
});

await check("Save to database sends price, Gaya, rules and guarantee numbers, then they are no longer local", async () => {
  reset({ editor: true, admin: true });
  S().setPrice(anyPrice(), 456);
  S().setPrice("Gaya", 77);
  S().setRule("warMax", 4);
  S().savePity(item(), 6, 3);
  await S().saveLocal();
  ok(tables().includes("vz_prices"), "prices not saved: " + tables());
  ok(tables().includes("vz_settings"), "rules not saved: " + tables());
  ok(tables().includes("vz_pity"), "guarantee number not saved: " + tables());
  const body = JSON.parse(writes().find(c => c.url.includes("vz_prices")).body);
  ok(body.some(r => r.name === anyPrice() && r.price === 456), "price row wrong: " + JSON.stringify(body));
  ok(body.some(r => r.name.startsWith("Gaya") && r.price === 77), "Gaya row wrong: " + JSON.stringify(body));
  ok(Object.keys(S().settings.over).length === 0, "prices still marked as local");
  ok(S().settings.localCfg === false, "rules still marked as local");
  ok(Object.keys(S().settings.overPity).length === 0, "guarantee numbers still marked as local");
});

await check("a 0 guarantee number is removed from the database on save", async () => {
  reset({ editor: true, admin: true });
  useApp.setState(s => ({ data: { ...s.data, pity: { [item()]: { 6: 3 } } } }));
  S().savePity(item(), 6, 0);
  ok(S().settings.overPity[item()][6] === 0, "removal not kept as a local change");
  await S().saveLocal();
  ok(writes().some(c => c.method === "DELETE" && c.url.includes("vz_pity")), "nothing was deleted");
});

await check("an editor who is not an admin saves prices but not guarantee numbers", async () => {
  reset({ editor: true, admin: false });
  S().setPrice(anyPrice(), 7);
  S().savePity(item(), 6, 3);
  await S().saveLocal();
  ok(tables().includes("vz_prices"), "price not saved");
  ok(!tables().includes("vz_pity"), "guarantee number was saved");
});

await check("someone who is not an editor cannot save", async () => {
  reset({ editor: false, admin: false });
  S().setPrice(anyPrice(), 9);
  await S().saveLocal();
  ok(writes().length === 0, "database was written");
  ok(S().settings.over[anyPrice()] === 9, "local change lost");
});

await check("a failed save keeps the changes in this browser", async () => {
  reset({ editor: true, admin: true });
  S().setPrice(anyPrice(), 11);
  failNext = true;
  await S().saveLocal();
  ok(S().settings.over[anyPrice()] === 11, "local change lost");
  ok(S().db.note && S().db.note.bad, "no error shown");
  ok(S().db.saving === false, "still saving");
});

await check("someone who is not an editor cannot fill the database", async () => {
  reset({ editor: false, admin: false, empty: true });
  await S().seedShared();
  ok(writes().length === 0, "database was written");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
