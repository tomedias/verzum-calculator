// Checks the Admin tab's draft: changes stay in the draft until Publish, undo and redo work, and Publish sends
// each kind of change to the right table. See admin.html for how to run them. fetch is replaced, so these never
// talk to the real database.
import { useApp } from "../src/store/useApp.js";
import { useAdmin, countChanges, diffList } from "../src/store/admin.js";
import { makePublished } from "../src/store/shared.js";
import { clearCopy } from "../src/lib/copy.js";
import { rows, answerFor } from "./fixture.js";

const results = [];
const calls = [];
let failTable = null;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url), method = opts.method || "GET";
  calls.push({ url: u, method, body: opts.body });
  if (failTable && method !== "GET" && u.includes("/rest/v1/" + failTable)) return new Response('{"message":"no"}', { status: 403, headers: { "Content-Type": "application/json" } });
  if (method === "DELETE") return new Response("[{}]", { status: 200, headers: { "Content-Type": "application/json" } });
  if (u.includes("/rpc/")) return new Response("true", { status: 200, headers: { "Content-Type": "application/json" } });
  return new Response(JSON.stringify(answerFor(u)), { status: 200, headers: { "Content-Type": "application/json" } });
};
const writes = () => calls.filter(c => c.method !== "GET" && !c.url.includes("/rpc/"));
const tables = () => writes().map(c => c.method + " " + c.url.split("/rest/v1/")[1].split("?")[0]);
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

const session = { access_token: "x", refresh_token: "y", expires_at: Date.now() + 3600000, email: "admin@example.com" };
useApp.getState().adopt(rows);   // the store starts empty
const A = () => useAdmin.getState();
const item = () => useApp.getState().data.items[0].n;
function reset(admin = true) {
  calls.length = 0;
  failTable = null;
  const { data } = useApp.getState();
  useApp.setState(s => ({
    published: makePublished([], [], [{ item: data.items[0].n, level: 6, fails: 3 }], data),
    db: { ...s.db, on: true, status: "ok", session, editor: admin, admin, saving: false, note: null },
  }));
  useAdmin.setState({ draft: { items: {}, pity: {} }, past: [], future: [], publishing: false, note: null });
}

await check("a recipe change stays in the draft and writes nothing", async () => {
  reset();
  A().edit("recipes", r => { r[0].opts[0][0][1] = 99; });
  ok(countChanges(A().draft) === 1, "count was " + countChanges(A().draft));
  ok(writes().length === 0, "database was written");
  const d = diffList(A().draft, useApp.getState().published);
  ok(d.length === 1 && d[0].to === 99, "diff wrong: " + JSON.stringify(d));
});

await check("changing a value back drops it from the draft", async () => {
  reset();
  const was = useApp.getState().published.recipes[0].opts[0][0][1];
  A().edit("recipes", r => { r[0].opts[0][0][1] = 99; });
  A().edit("recipes", r => { r[0].opts[0][0][1] = was; });
  ok(countChanges(A().draft) === 0, "still counted as a change");
});

await check("undo and redo", async () => {
  reset();
  A().edit("rules", r => { r.rules.warMax = 7; });
  A().setPity(item(), 2, 4);
  ok(countChanges(A().draft) === 2, "two changes expected");
  A().undo();
  ok(countChanges(A().draft) === 1 && !A().draft.pity[item()], "undo did not remove the last change");
  A().redo();
  ok(A().draft.pity[item()][2] === 4, "redo did not bring it back");
});

await check("publish sends settings, items and guarantee numbers to their tables, then the draft is empty", async () => {
  reset();
  A().edit("recipes", r => { r[0].opts[0][0][1] = 99; });
  A().edit("extra", x => { x.book.pages = 51; });
  A().editItem(item(), it => { it.steps[0].yang = 12345; });
  A().setPity(item(), 2, 4);   // new number: upsert
  A().setPity(item(), 6, 0);   // existing number set to 0: delete
  await A().publish();
  const t = tables();
  ok(t.includes("POST vz_settings"), "settings not saved: " + t);
  ok(t.includes("POST vz_items"), "item not saved: " + t);
  ok(t.includes("POST vz_pity"), "number not saved: " + t);
  ok(t.includes("DELETE vz_pity"), "number not removed: " + t);
  const rows = JSON.parse(writes().find(c => c.url.includes("vz_settings")).body).map(r => r.key).sort();
  ok(rows.join() === "extra,recipes", "wrong settings rows: " + rows);
  ok(countChanges(A().draft) === 0, "draft not empty: " + JSON.stringify(A().draft));
  ok(!A().note.bad, "error shown: " + JSON.stringify(A().note));
});

await check("only what changed is sent (rules untouched)", async () => {
  reset();
  A().edit("rules", r => { r.thr = 0.33; });
  await A().publish();
  const rows = JSON.parse(writes()[0].body);
  ok(rows.length === 1 && rows[0].key === "rules" && rows[0].value.thr === 0.33, "wrong rows: " + JSON.stringify(rows));
});

await check("a failed publish keeps the unsaved part in the draft", async () => {
  reset();
  A().edit("rules", r => { r.thr = 0.5; });
  A().editItem(item(), it => { it.lv = 77; });
  failTable = "vz_items";
  await A().publish();
  ok(A().draft.rules === undefined, "saved rules still in the draft");
  ok(A().draft.items[item()] && A().draft.items[item()].lv === 77, "unsaved item lost");
  ok(A().note.bad, "no error shown");
  ok(A().publishing === false, "still publishing");
});

await check("a new crafting item is published as the crafts row", async () => {
  reset();
  A().edit("crafts", l => { l.push({ id: "c1", name: "Test item", namePt: "Item de teste", icon: "https://example.com/i.png", yang: 1000, chance: 0.5, items: [["Gaya", 2]] }); });
  ok(countChanges(A().draft) === 1, "not counted");
  await A().publish();
  const row = JSON.parse(writes().find(c => c.url.includes("vz_settings")).body)[0];
  ok(row.key === "crafts" && row.value[0].namePt === "Item de teste" && row.value[0].chance === 0.5, "wrong row: " + JSON.stringify(row));
});

await check("someone who is not an admin cannot publish", async () => {
  reset(false);
  useAdmin.setState({ draft: { items: {}, pity: {}, rules: { rules: {}, thr: 0.9 } } });
  await A().publish();
  ok(writes().length === 0, "database was written");
});

await check("discard empties the draft and can be undone", async () => {
  reset();
  A().setPity(item(), 1, 5);
  A().discardAll();
  ok(countChanges(A().draft) === 0, "draft not empty");
  A().undo();
  ok(A().draft.pity[item()][1] === 5, "undo of discard failed");
});

await clearCopy();   // loading the shared data saved one

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
