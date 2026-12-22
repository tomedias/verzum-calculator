// Checks for the server file (a whole server's rows as one JSON file). No test library: see index.html for how to run them.
import { toServerFile, fromServerFile, serverFileName } from "../src/lib/serverFile.js";
import { rows } from "./fixture.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

const R = { prices: [{ name: "A", price: 1 }], settings: [{ key: "site", value: { name: "Verzum" } }], items: [], pity: [] };
check("a server file round trip gives the same rows", () => {
  const f = toServerFile(R, "Verzum", new Date("2026-12-21T10:00:00Z"));
  ok(f.format === "metin2-calculator-server" && f.v === 1 && f.site === "Verzum" && f.exportedAt === "2026-12-21T10:00:00.000Z", JSON.stringify(f).slice(0, 120));
  ok(JSON.stringify(fromServerFile(JSON.parse(JSON.stringify(f)))) === JSON.stringify(R), "rows");
});
check("anything else is not a server file", () => {
  for (const bad of [null, {}, { format: "x", v: 1, prices: [], settings: [], items: [], pity: [] }, { ...toServerFile(R, "V"), pity: 3 }]) ok(fromServerFile(bad) === null, JSON.stringify(bad));
});
check("the file name carries the site and the day", () => ok(serverFileName("Verzum", new Date("2026-12-21T10:00:00Z")) === "verzum-server-2026-12-21.json", "name"));
check("the fixture is a server file holding the moved rows", () => {
  ok(rows.items.length >= 151 && rows.pity.length > 1000, rows.items.length + " items, " + rows.pity.length + " numbers");
  for (const k of ["site","scrolls","materials","icons","names","vnums","damage","damageRecipes","rules","recipes","extra"]) ok(rows.settings.some(r => r.key === k), k);
  ok(!JSON.stringify(rows).includes("updated_by"), "no editor emails");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = failed ? failed + " FAILED, " + (results.length - failed) + " passed" : "OK: " + results.length + " passed, 0 failed";
document.title = summary;
const out = document.getElementById("out");
out.textContent = "";
for (const line of [summary, ""].concat(results)) {
  const div = document.createElement("div");
  div.textContent = line || " ";
  if (line.startsWith("FAIL") || /FAILED/.test(line)) div.className = "fail";
  out.appendChild(div);
}
