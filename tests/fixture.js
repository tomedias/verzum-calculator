// The database rows the checks run against: tests/fixtures/verzum.json, a server file made by scripts/fetch-server.ps1.
import { fromServerFile } from "../src/lib/serverFile.js";
import { baseData } from "../src/store/rows.js";
import { defaultSettings } from "../src/store/settings.js";

const res = await fetch(new URL("./fixtures/verzum.json", import.meta.url));
export const rows = fromServerFile(await res.json());
export const data = baseData(rows);
export const fresh = () => defaultSettings(baseData(rows));   // the settings of a first visit
