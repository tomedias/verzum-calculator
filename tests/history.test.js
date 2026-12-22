// Checks for the price history: the maths behind the trend lines, and how the store loads and removes records.
// See history.html for how to run them. fetch is replaced, so these never talk to the real database.
import { groupRows, trendSeries, trendSummary, placePoints, stepPath, niceTicks, DAYS } from "../src/lib/history.js";
import { useApp } from "../src/store/useApp.js";
import { clearCopy } from "../src/lib/copy.js";
import { rows, answerFor } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

const DAY = 86400000, now = Date.parse("2026-12-17T12:00:00Z");
const iso = t => new Date(t).toISOString();
const rec = (id, name, price, old, daysAgo, by) => ({ id, name, price, old_price: old, changed_at: iso(now - daysAgo * DAY), changed_by_name: by || "" });

// ----- the maths

await check("records are grouped by name, oldest first, and the Gaya row is called Gaya", () => {
  const g = groupRows([rec(2, "Soul Stone", 20, 10, 1), rec(1, "Soul Stone", 10, 5, 3), rec(3, "Gaya (price of 1 Gaya)", 9, 8, 2), { name: "x", changed_at: "nonsense" }, null]);
  ok(Object.keys(g).sort().join() === "Gaya,Soul Stone", "names: " + Object.keys(g));
  ok(g["Soul Stone"][0].id === 1 && g["Soul Stone"][1].id === 2, "not oldest first");
  ok(g.Gaya[0].price === 9 && g.Gaya[0].old === 8, "Gaya values");
});

await check("the line starts at the price before the first change and ends now at the last price", () => {
  const list = groupRows([rec(1, "A", 12, 10, 20), rec(2, "A", 15, 12, 5)]).A;
  const p = trendSeries(list, now);
  ok(p.length === 4, "points: " + p.length);
  ok(p[0].t === now - DAYS * DAY && p[0].price === 10, "start " + JSON.stringify(p[0]));
  ok(p[3].t === now && p[3].price === 15, "end " + JSON.stringify(p[3]));
  ok(p[1].change && p[2].change && !p[0].change && !p[3].change, "change marks");
});

await check("a new price (no old price) starts the line at itself", () => {
  const p = trendSeries(groupRows([rec(1, "A", 7, null, 2)]).A, now);
  ok(p[0].price === 7, "start " + p[0].price);
});

await check("no changes in the window means no line", () => {
  ok(trendSeries(groupRows([rec(1, "A", 7, 6, 40)]).A, now).length === 0, "old record drawn");
  ok(trendSeries(null, now).length === 0, "null list");
});

await check("the summary gives the change, lowest and highest", () => {
  const s = trendSummary([{ price: 10 }, { price: 6 }, { price: 15 }]);
  ok(s.first === 10 && s.last === 15 && s.low === 6 && s.high === 15, JSON.stringify(s));
  ok(Math.abs(s.change - 0.5) < 1e-9, "change " + s.change);
  ok(trendSummary([{ price: 0 }, { price: 5 }]).change === null, "a start of 0 gave a percentage");
  ok(trendSummary([]) === null, "empty");
});

await check("paths never hold NaN: one point, equal prices, a huge jump", () => {
  const cases = [[{ t: 1, price: 5 }], [{ t: 1, price: 5 }, { t: 2, price: 5 }], [{ t: 1, price: 1 }, { t: 2, price: 1000000 }, { t: 3, price: 1000000 }]];
  for (const c of cases) {
    const d = stepPath(placePoints(c, 84, 22, 3));
    ok(d.startsWith("M") && !d.includes("NaN"), "path " + d);
  }
  ok(stepPath([]) === "", "empty path");
});

await check("steps go across then up or down, inside the box", () => {
  const pl = placePoints([{ t: 0, price: 10 }, { t: 5, price: 20 }, { t: 10, price: 20 }], 100, 50, 5);
  ok(pl[0].x === 5 && pl[2].x === 95, "x " + pl.map(p => p.x));
  ok(pl[0].y === 45 && pl[1].y === 5, "y " + pl.map(p => p.y));
  ok(stepPath(pl) === "M5 45H50V5H95V5", stepPath(pl));
});

await check("price labels are round and cover the range", () => {
  const t = niceTicks(12000000, 18500000, 4);
  ok(t.length >= 2 && t[0] >= 12000000 && t[t.length - 1] <= 18500000, JSON.stringify(t));
  ok(t.every(v => v % 1000000 === 0 || v % 500000 === 0), "not round: " + t);
  ok(niceTicks(5, 5).length === 1, "flat range");
});

// ----- the store

const calls = [];
const tables = url => json(answerFor(url));   // the shared data, and no rows for anything else
let answer = tables;
globalThis.fetch = async (url, opts = {}) => { calls.push({ url: String(url), method: opts.method || "GET" }); return answer(String(url), opts); };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const S = () => useApp.getState();
S().adopt(rows);   // the store starts empty
const session = { access_token: "x", refresh_token: "y", expires_at: Date.now() + 3600000, email: "a@example.com" };
const historyCalls = () => calls.filter(c => c.url.includes("vz_price_history"));
function reset(db) {
  calls.length = 0;
  answer = tables;
  useApp.setState(s => ({ history: { status: "idle", rows: [] }, db: { ...s.db, on: true, status: "ok", session, editor: false, admin: false, saving: false, note: null, ...db } }));
}

await check("loading the shared data does not ask for the history", async () => {
  reset();
  await S().loadShared();
  ok(S().db.status === "ok", "not loaded: " + S().db.status);
  ok(historyCalls().length === 0, "history asked: " + JSON.stringify(historyCalls()));
});

await check("the history is asked for once per visit, and again only when forced", async () => {
  reset();
  answer = url => (url.includes("vz_price_history") ? json([rec(1, "A", 2, 1, 1)]) : tables(url));
  await S().loadHistory();
  await S().loadHistory();
  ok(historyCalls().length === 1, "asked " + historyCalls().length + " times");
  ok(S().history.status === "ok" && S().history.rows.length === 1, "not kept");
  await S().loadHistory(true);
  ok(historyCalls().length === 2, "force did not ask again");
});

await check("nothing is asked when the shared data is not loaded", async () => {
  reset({ status: "error" });
  await S().loadHistory();
  ok(historyCalls().length === 0, "asked anyway");
  ok(S().history.status === "idle", S().history.status);
});

await check("a missing history table leaves prices alone and only hides the trend lines", async () => {
  reset();
  const before = JSON.stringify(S().settings.prices);
  answer = url => (url.includes("vz_price_history") ? json({ message: "not found" }, 404) : tables(url));
  await S().loadHistory();
  ok(S().history.status === "error" && S().history.rows.length === 0, S().history.status);
  ok(JSON.stringify(S().settings.prices) === before, "prices changed");
});

await check("the page never writes history records, it only reads them", async () => {
  reset({ editor: true });
  S().setPrice(S().data.allm[0], 4321);
  await S().savePrices();
  await new Promise(r => setTimeout(r, 20));
  const writes = historyCalls().filter(c => c.method !== "GET");
  ok(writes.length === 0, "history written: " + JSON.stringify(writes));
  ok(historyCalls().length === 1, "history not reloaded after the save");
});

await check("only an admin can remove a record, and it leaves the list", async () => {
  reset({ admin: false });
  useApp.setState({ history: { status: "ok", rows: [rec(7, "A", 2, 1, 1), rec(8, "A", 3, 2, 1)] } });
  ok(await S().removeHistory(7) === false && historyCalls().length === 0, "a non-admin removed a record");
  reset({ admin: true });
  useApp.setState({ history: { status: "ok", rows: [rec(7, "A", 2, 1, 1), rec(8, "A", 3, 2, 1)] } });
  answer = (url, o) => (o.method === "DELETE" ? json([{ id: 7 }]) : json([]));
  ok(await S().removeHistory(7) === true, "not removed");
  const del = historyCalls().find(c => c.method === "DELETE");
  ok(del && del.url.includes("id=eq.7") && del.url.includes("select=id"), "wrong request: " + (del && del.url));
  ok(S().history.rows.map(r => r.id).join() === "8", "still listed");
});

await check("a removal the database refused is reported as not removed", async () => {
  reset({ admin: true });
  useApp.setState({ history: { status: "ok", rows: [rec(7, "A", 2, 1, 1)] } });
  answer = (url, o) => (o.method === "DELETE" ? json([]) : json([]));
  ok(await S().removeHistory(7) === false, "reported as removed");
  ok(S().history.rows.length === 1, "dropped from the list");
});

await clearCopy();   // loading the shared data saved one

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
