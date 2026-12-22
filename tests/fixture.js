// The database rows the checks run against: tests/fixtures/verzum.json, a server file made by scripts/fetch-server.ps1.
import { fromServerFile } from "../src/lib/serverFile.js";
import { baseData } from "../src/store/rows.js";
import { defaultSettings } from "../src/store/settings.js";

const res = await fetch(new URL("./fixtures/verzum.json", import.meta.url));
export const rows = fromServerFile(await res.json());
export const data = baseData(rows);
export const fresh = () => defaultSettings(baseData(rows));   // the settings of a first visit

// What the database answers for an address: the rows of its table, a page at a time as dbGetAll asks for them, and
// nothing for anything else. For the checks that replace fetch. It refuses what the page must never ask for: every column
// of a table, or updated_by (editors' emails).
export function answerFor(url, from = rows) {
  if (/select=\*|updated_by/.test(decodeURIComponent(url))) throw new TypeError("the page must not ask for " + url);
  const table = /\/rest\/v1\/vz_(prices|settings|items|pity)\?/.exec(url);
  if (!table) return [];
  const q = new URL(url).searchParams, offset = +q.get("offset") || 0;
  return from[table[1]].slice(offset, offset + (+q.get("limit") || Infinity));
}
