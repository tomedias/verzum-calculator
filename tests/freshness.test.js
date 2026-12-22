// Checks for price freshness: how old each shared price is, which ones are flagged, and that editors' emails only
// reach editors. See freshness.html for how to run them. fetch is replaced, so these never talk to the real database.
import { ageOf, stalePrices, ago, priceAgeFrom, freshnessFrom, FRESHNESS } from "../src/lib/freshness.js";
import { useApp } from "../src/store/useApp.js";
import { clearCopy } from "../src/lib/copy.js";
import { rows, answerFor } from "./fixture.js";
import { GAYA_ROW } from "../src/store/shared.js";
import en from "../src/i18n/en.js";
import pt from "../src/i18n/pt.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = async (name, fn) => {
  try { await fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); }
};

const DAY = 86400000, NOW = Date.parse("2026-12-17T12:00:00Z");
const data = (age, freshness) => ({ priceAge: age, freshness: freshness || { ...FRESHNESS } });
const settings = (over, prices, gaya) => ({ over: over || {}, prices: prices || {}, gaya: gaya || 0 });
const at = days => ({ at: NOW - days * DAY, checked: true });

// ----- the pure parts

await check("ages: under 7 days fresh, 7 to 30 aging, past 30 old", () => {
  const d = data({ a: at(6.9), b: at(7), c: at(30), e: at(30.1) });
  const s = settings();
  ok(ageOf("a", d, s, NOW) === "fresh", "6.9 days: " + ageOf("a", d, s, NOW));
  ok(ageOf("b", d, s, NOW) === "aging", "7 days: " + ageOf("b", d, s, NOW));
  ok(ageOf("c", d, s, NOW) === "aging", "30 days: " + ageOf("c", d, s, NOW));
  ok(ageOf("e", d, s, NOW) === "old", "30.1 days: " + ageOf("e", d, s, NOW));
});

await check("limits from the database replace the built-in ones; nonsense falls back", () => {
  const d = data({ a: at(3) }, freshnessFrom({ warnDays: 1, oldDays: 2 }));
  ok(ageOf("a", d, settings(), NOW) === "old", "3 days with a 2-day limit");
  const f = freshnessFrom({ warnDays: "x", oldDays: -4 });
  ok(f.warnDays === FRESHNESS.warnDays && f.oldDays === FRESHNESS.oldDays, JSON.stringify(f));
  ok(freshnessFrom({ warnDays: 40, oldDays: 10 }).warnDays === 10, "warn limit past the old limit");
});

await check("a price changed in this browser is 'local', whatever its date", () => {
  ok(ageOf("a", data({ a: at(90) }), settings({ a: 5 }), NOW) === "local", "not local");
});

await check("a starting price no editor saved is 'unchecked', even if dated today", () => {
  ok(ageOf("a", data({ a: { at: NOW, checked: false } }), settings(), NOW) === "unchecked", "not unchecked");
});

await check("a price with no date is 'unknown' and never counted as out of date", () => {
  const d = data({ b: { at: null, checked: null } }), s = settings({}, { a: 5, b: 5 });
  ok(ageOf("a", d, s, NOW) === "unknown" && ageOf("b", d, s, NOW) === "unknown", "not unknown");
  ok(stalePrices(["a", "b"], d, s, NOW).length === 0, "counted");
});

await check("out-of-date list: skips prices of 0, counts Gaya, counts a name once", () => {
  const d = data({ a: at(40), b: at(40), c: at(1), Gaya: { at: NOW, checked: false } });
  const s = settings({}, { a: 5, b: 0, c: 5 }, 18500000);
  const list = stalePrices(["a", "a", "b", "c", "Gaya"], d, s, NOW);
  ok(list.join() === "a,Gaya", list.join());
});

await check("database rows become priceAge, the Gaya row under 'Gaya', with emails only from the editors' list", () => {
  const rows = [
    { name: GAYA_ROW, price: 1, updated_at: "2026-12-10T00:00:00Z", by_editor: true },
    { name: "Mithril", price: 2, updated_at: "2026-12-01T00:00:00Z", by_editor: false },
    { name: "Clam", price: 3 },
  ];
  const age = priceAgeFrom(rows, [{ name: GAYA_ROW, updated_by: "ed@example.com" }], GAYA_ROW);
  ok(age.Gaya && age.Gaya.at === Date.parse("2026-12-10T00:00:00Z") && age.Gaya.checked === true, JSON.stringify(age.Gaya));
  ok(age.Gaya.by === "ed@example.com", "who not kept");
  ok(age.Mithril.checked === false && !("by" in age.Mithril), JSON.stringify(age.Mithril));
  ok(age.Clam.at === null && age.Clam.checked === null, JSON.stringify(age.Clam));
});

await check("'3 days ago' in English and Portuguese", () => {
  const e = ago(NOW - 3 * DAY, "en", NOW), p = ago(NOW - 3 * DAY, "pt", NOW);
  ok(e === "3 days ago", e);
  ok(p === "há 3 dias", p);
  ok(ago(NOW - 90 * DAY, "en", NOW) === "3 months ago", ago(NOW - 90 * DAY, "en", NOW));
});

await check("every interface text key is in both English and Portuguese", () => {
  const a = Object.keys(en).filter(k => !(k in pt)), b = Object.keys(pt).filter(k => !(k in en));
  ok(!a.length, "missing in pt.js: " + a.join(", "));
  ok(!b.length, "missing in en.js: " + b.join(", "));
});

// ----- loading from the database

const calls = [];
let opt = {};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  calls.push(url);
  if (url.includes("/rpc/vz_is_editor")) return json(!!opt.editor);
  if (url.includes("/rpc/vz_is_admin")) return json(false);
  if (url.includes("/rpc/vz_price_stamps")) return opt.editor ? json([{ name: "Mithril", updated_at: "2026-12-01T00:00:00Z", updated_by: "ed@example.com" }]) : json([]);
  if (url.includes("/vz_prices?")) {
    if (opt.down) return json({ message: "down" }, 500);
    if (url.includes("by_editor") && opt.noByEditor) return json({ message: "column vz_prices.by_editor does not exist" }, 400);
    const row = { name: "Mithril", price: 190000000, updated_at: "2026-12-01T00:00:00Z" };
    if (url.includes("by_editor")) row.by_editor = true;
    return json([row]);
  }
  if (opt.down) return json({ message: "down" }, 500);
  return json(answerFor(url));
};
const session = { access_token: "x", refresh_token: "y", expires_at: Date.now() + 3600000, email: "ed@example.com" };
const S = () => useApp.getState();
S().adopt(rows);   // the store starts empty
async function load(o) {
  opt = o; calls.length = 0;
  S().resetSettings();
  useApp.setState(s => ({ db: { ...s.db, on: true, status: "ok", session: o.signedIn ? session : null, editor: false, note: null } }));
  await S().loadShared();
}

await check("the page asks for when each price was saved and whether an editor saved it", async () => {
  await load({});
  ok(calls.some(u => u.includes("vz_prices?select=name,price,updated_at,by_editor")), calls.join("\n"));
  const a = S().data.priceAge.Mithril;
  ok(S().db.status === "ok" && a && a.at === Date.parse("2026-12-01T00:00:00Z") && a.checked === true, JSON.stringify(a));
});

await check("before supabase-price-freshness.sql has run, the page still loads, with dates", async () => {
  await load({ noByEditor: true });
  ok(S().db.status === "ok", "status " + S().db.status);
  ok(S().settings.prices.Mithril === 190000000, "price not applied");
  ok(S().data.priceAge.Mithril.at !== null && S().data.priceAge.Mithril.checked === null, JSON.stringify(S().data.priceAge.Mithril));
});

await check("a visitor never asks who saved a price, and gets no emails", async () => {
  await load({});
  ok(!calls.some(u => u.includes("vz_price_stamps")), "asked");
  ok(!JSON.stringify(S().data.priceAge).includes("@"), "an email reached the page");
});

await check("an editor sees who saved a price", async () => {
  await load({ editor: true, signedIn: true });
  ok(S().data.priceAge.Mithril.by === "ed@example.com", JSON.stringify(S().data.priceAge.Mithril));
});

await check("dates are not kept in this browser's saved settings", async () => {
  await load({});
  ok(!(localStorage.getItem("vz-calc-v1") || "").includes("priceAge"), "saved");
});

await check("when the database cannot be reached, the page says so and flags nothing", async () => {
  useApp.setState(s => ({ data: { ...s.data, priceAge: {} } }));
  await load({ down: true });
  ok(S().db.status === "error", "status " + S().db.status);
  ok(Object.keys(S().data.priceAge).length === 0, "dates appeared");
});

await clearCopy();   // loading the shared data saved one

const failed = results.filter(r => r.startsWith("FAIL")).length;
document.title = failed ? failed + " FAILED" : "all " + results.length + " passed";
document.getElementById("out").textContent = results.join("\n") + "\n\n" + document.title;
