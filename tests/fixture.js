// The database rows the checks run against: tests/fixtures/verzum.json, a server file made by scripts/fetch-server.ps1.
import { fromServerFile } from "../src/lib/serverFile.js";

const res = await fetch(new URL("./fixtures/verzum.json", import.meta.url));
export const rows = fromServerFile(await res.json());
