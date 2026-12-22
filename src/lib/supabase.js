// A very small Supabase client: plain fetch calls to the REST and auth endpoints.
import { DB } from "../config.js";

export const DB_ON = !!(DB.url && DB.key);
const base = () => DB.url.replace(/\/+$/, "");
const headers = session => ({
  apikey: DB.key,
  Authorization: "Bearer " + (session ? session.access_token : DB.key),
  "Content-Type": "application/json",
});

// grant is "password" ({ email, password }) or "refresh_token" ({ refresh_token }).
export async function authCall(grant, body) {
  const r = await fetch(base() + "/auth/v1/token?grant_type=" + grant, {
    method: "POST",
    headers: { apikey: DB.key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "the server answered " + r.status);
  return j;
}

export async function dbGet(path, session) {
  const r = await fetch(base() + "/rest/v1/" + path, { headers: headers(session) });
  if (!r.ok) throw new Error("the server answered " + r.status);
  return r.json();
}

// Every row of a table, read in pages: the database hands out at most 1000 rows per request.
// `path` must sort the rows (order=...) so that the pages do not overlap.
export async function dbGetAll(path, session) {
  const size = 1000, rows = [];
  for (;;) {
    const page = await dbGet(path + "&limit=" + size + "&offset=" + rows.length, session);
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

export async function dbUpsert(table, rows, key, session) {
  const r = await fetch(base() + "/rest/v1/" + table + "?on_conflict=" + key, {
    method: "POST",
    headers: { ...headers(session), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || "the server answered " + r.status);
  }
}

// Removes the rows that `path` selects and returns them, so the caller can tell whether anything was removed:
// the database answers "done" without an error when the user is not allowed to remove a row.
export async function dbDelete(path, session) {
  const r = await fetch(base() + "/rest/v1/" + path, { method: "DELETE", headers: { ...headers(session), Prefer: "return=representation" } });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || "the server answered " + r.status);
  }
  return r.json();
}

// Uploads an image to the public "vz-icons" storage bucket (admins only) and returns its public address.
// Every upload gets a new file name, so an address never shows a different picture later, and browsers may keep it for a
// year (without the cache-control header the storage serves it as "no-cache").
export async function dbUploadIcon(blob, session, folder = "crafts") {
  const ext = blob.type === "image/svg+xml" ? "svg" : "png";
  const name = folder + "/" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + "." + ext;
  const r = await fetch(base() + "/storage/v1/object/vz-icons/" + name, {
    method: "POST",
    headers: { apikey: DB.key, Authorization: "Bearer " + (session ? session.access_token : DB.key), "Content-Type": blob.type || "image/png", "cache-control": "max-age=31536000" },
    body: blob,
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || j.error || "the server answered " + r.status);
  }
  return base() + "/storage/v1/object/public/vz-icons/" + name;
}

// Asks a database function that answers true or false. Anything else counts as false, including a function
// that does not exist yet.
async function dbAsk(fn, session) {
  try {
    const r = await fetch(base() + "/rest/v1/rpc/" + fn, { method: "POST", headers: headers(session), body: "{}" });
    return r.ok && (await r.json()) === true;
  } catch (e) {
    return false;
  }
}
// Calls a database function that returns rows.
export async function dbRpc(fn, session) {
  const r = await fetch(base() + "/rest/v1/rpc/" + fn, { method: "POST", headers: headers(session), body: "{}" });
  if (!r.ok) throw new Error("the server answered " + r.status);
  return r.json();
}
export const dbIsEditor = session => dbAsk("vz_is_editor", session);   // may save prices for everyone
export const dbIsAdmin = session => dbAsk("vz_is_admin", session);     // may also change everything else (Admin tab)
