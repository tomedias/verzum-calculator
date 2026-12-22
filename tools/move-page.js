// The page behind move.html: shows what the move would write, and writes it when an admin signs in and asks.
import { authCall, dbGet, dbGetAll, dbUpsert, dbIsAdmin, dbUploadIcon } from "../src/lib/supabase.js";
import { builtInRows } from "../src/data/asRows.js";
import { planMove } from "./move.js";

const el = id => document.getElementById(id);
const say = (text, bad) => { el("status").textContent = text; el("status").className = bad ? "fail" : ""; };
const PENDING = "(uploaded when you press the button)";

async function liveRows(session) {
  const [prices, settings, items, pity] = await Promise.all([
    dbGetAll("vz_prices?select=name,price,updated_at,by_editor&order=name", session),
    dbGet("vz_settings?select=key,value", session),
    dbGetAll("vz_items?select=name,sort,data&order=sort,name", session),
    // this table only exists once supabase-admin-pity.sql has been run
    dbGetAll("vz_pity?select=item,level,fails&order=item,level", session).catch(() => []),
  ]);
  return { prices, settings, items, pity };
}

const planFor = (live, assets) => planMove(builtInRows(assets), live);

function show(plan) {
  const keys = rows => (rows.length ? rows.map(r => "  " + r.key).join("\n") : "  nothing");
  el("out").textContent = "Rows to add (" + plan.add.length + "):\n" + keys(plan.add) +
    "\n\nRows to fill in (" + plan.patch.length + "):\n" + keys(plan.patch) +
    "\n\nReport (left as it is):\n" + (plan.report.length ? plan.report.map(l => "  " + l).join("\n") : "  no differences");
}

// An image of the site, uploaded to the database's storage; returns its public address.
async function upload(path, type, session) {
  const r = await fetch(path);
  if (!r.ok) throw new Error("could not read " + path);
  return dbUploadIcon(new Blob([await r.arrayBuffer()], { type }), session, "site");
}

async function move(email, password) {
  say("Signing in…");
  const session = await authCall("password", { email, password });
  if (!(await dbIsAdmin(session))) { say("This account is not an admin: nothing was changed.", true); return; }

  say("Copying…");
  const live = await liveRows(session);
  const assets = { logo: PENDING, sheet: PENDING };
  const adding = new Set(planFor(live, assets).add.map(r => r.key));
  if (adding.has("icons")) assets.sheet = await upload("../src/assets/sprite.png", "image/png", session);
  if (adding.has("site")) assets.logo = await upload("../src/assets/logo.svg", "image/svg+xml", session);
  const { add, patch } = planFor(live, assets);
  if (add.length) await dbUpsert("vz_settings", add, "key", session, true);
  if (patch.length) await dbUpsert("vz_settings", patch, "key", session);

  const after = planFor(await liveRows(session), assets);
  show(after);
  const done = !after.add.length && !after.patch.length;
  say(done ? "Done: the database has everything. The report is below." : "Something is still missing: see below.", !done);
}

el("form").addEventListener("submit", async e => {
  e.preventDefault();
  el("go").disabled = true;
  try {
    await move(el("email").value, el("password").value);
  } catch (err) {
    say("Failed: " + err.message, true);
  }
  el("go").disabled = false;
});

try {
  show(planFor(await liveRows(), { logo: PENDING, sheet: PENDING }));
  say("This is the plan. Nothing has been written.");
  el("go").disabled = false;
} catch (err) {
  say("Could not read the database: " + err.message, true);
}
