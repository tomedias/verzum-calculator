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

export async function dbUpsert(table, rows, key, session, keepExisting) {
  const r = await fetch(base() + "/rest/v1/" + table + "?on_conflict=" + key, {
    method: "POST",
    headers: { ...headers(session), Prefer: "resolution=" + (keepExisting ? "ignore" : "merge") + "-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.message || "the server answered " + r.status);
  }
}

export async function dbIsEditor(session) {
  try {
    const r = await fetch(base() + "/rest/v1/rpc/vz_is_editor", { method: "POST", headers: headers(session), body: "{}" });
    return r.ok && (await r.json()) === true;
  } catch (e) {
    return false;
  }
}
