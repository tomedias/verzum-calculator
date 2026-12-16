// Checks that nothing reaches the shared database unless admin mode is on. See admin-mode.html for how to run them.
// fetch is replaced, so these never talk to the real database.
import { useApp } from "../src/store/useApp.js";

const results = [];
const calls = [];
globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url: String(url), method: opts.method || "GET" });
  return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
};
const writes = () => calls.filter(c => c.method !== "GET");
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
  useApp.setState(s => ({ db: { ...s.db, on: true, status: "ok", empty: false, session, editor: false, admin: false, adminMode: false, note: null, ...db } }));
}
const anyPrice = () => S().data.allm[0];
const item = () => S().data.items[0].n;

await check("admin mode starts off", async () => {
  ok(useApp.getState().db.adminMode === false, "adminMode was " + useApp.getState().db.adminMode);
});

await check("an admin with admin mode off: a price change stays in this browser", async () => {
  reset({ editor: true, admin: true });
  S().setPrice(anyPrice(), 123);
  await wait();
  ok(writes().length === 0, "database was written: " + JSON.stringify(writes()));
  ok(S().settings.over[anyPrice()] === 123, "price not kept as a local change");
  ok(S().settings.prices[anyPrice()] === 123, "price not shown");
});

await check("an admin with admin mode off: rule changes stay in this browser", async () => {
  reset({ editor: true, admin: true });
  S().setRule("warMax", 5);
  await wait();
  ok(writes().length === 0, "database was written");
  ok(S().settings.localCfg === true, "not marked as a local change");
});

await check("an admin with admin mode off: a guarantee number is not saved", async () => {
  reset({ editor: true, admin: true });
  S().savePity(item(), 6, 3);
  await wait();
  ok(writes().length === 0, "database was written");
  ok(!(S().data.pity[item()] || {})[6], "shared number was changed");
});

await check("an admin with admin mode off cannot fill the database", async () => {
  reset({ editor: true, admin: true, empty: true });
  await S().seedShared();
  ok(writes().length === 0, "database was written");
});

await check("an admin with admin mode on: price, rule and guarantee number are saved", async () => {
  reset({ editor: true, admin: true });
  S().setAdminMode(true);
  ok(S().db.adminMode === true, "admin mode did not turn on");
  S().setPrice(anyPrice(), 456);
  S().setRule("warMax", 4);
  S().savePity(item(), 6, 3);
  await wait();
  const tables = writes().map(c => c.url.split("/rest/v1/")[1].split("?")[0]);
  ok(tables.includes("vz_prices"), "price not saved: " + tables);
  ok(tables.includes("vz_settings"), "rule not saved: " + tables);
  ok(tables.includes("vz_pity"), "guarantee number not saved: " + tables);
  ok(!(anyPrice() in S().settings.over), "price still marked as local");
});

await check("an editor (not admin) in admin mode saves prices but not guarantee numbers", async () => {
  reset({ editor: true, admin: false });
  S().setAdminMode(true);
  S().setPrice(anyPrice(), 7);
  S().savePity(item(), 6, 3);
  await wait();
  const tables = writes().map(c => c.url.split("/rest/v1/")[1].split("?")[0]);
  ok(tables.includes("vz_prices"), "price not saved");
  ok(!tables.includes("vz_pity"), "guarantee number was saved");
});

await check("turning admin mode off again keeps changes local", async () => {
  reset({ editor: true, admin: true });
  S().setAdminMode(true);
  S().setAdminMode(false);
  S().setPrice(anyPrice(), 9);
  await wait();
  ok(writes().length === 0, "database was written");
});

await check("someone who is not an editor cannot turn admin mode on", async () => {
  reset({ editor: false, admin: false });
  S().setAdminMode(true);
  ok(S().db.adminMode === false, "admin mode turned on");
});

await check("signing out turns admin mode off", async () => {
  reset({ editor: true, admin: true });
  S().setAdminMode(true);
  S().signOut();
  ok(S().db.adminMode === false, "admin mode still on");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
