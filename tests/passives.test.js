// Checks for the Passives tab's "what each level gives" tables (lib/passiveTable.js). No test library: see index.html
// for how to run them.
import { passiveTables, levelRows, currentRow } from "../src/lib/passiveTable.js";

const results = [];
function check(name, fn) {
  try { fn(); results.push("PASS  " + name); }
  catch (e) { results.push("FAIL  " + name + ": " + e.message); }
}
const ok = (v, msg) => { if (!v) throw new Error(msg || "not true"); };

// levels are positions in PASSIVE_LEVELS: 0 = level 1, 9 = 10, 20 = M1, 24 = M5
const table = {
  key: "brave", levels: [0, 9, 20, 21, 24],
  rows: [
    { name: "Strength against Metin stones", names: { pt: "Forte contra Pedras Metin" }, pct: true, values: [2, 2, 4, 4, 4] },
    { name: "Attack value (PvM)", names: {}, pct: false, values: [5, 10, 17, 17, 24] },
  ],
};

check("a level that gives the same as the one before is skipped", () => {
  ok(levelRows(table).map(r => r.level).join() === "0,9,20,24", levelRows(table).map(r => r.level).join());
});
check("each row says which of its bonuses went up", () => {
  const r = levelRows(table);
  ok(r[1].values.join() === "2,10" && r[1].changed.join() === "false,true", JSON.stringify(r[1]));
  ok(r[2].changed.join() === "true,true", JSON.stringify(r[2]));
  ok(r[0].changed.every(Boolean), "the first level counts as new");
});
check("a skipped level is compared with the last one shown, so nothing is lost", () => {
  const t = { key: "x", levels: [0, 1, 2], rows: [{ name: "A", pct: false, values: [1, 1, 2] }] };
  ok(levelRows(t).map(r => r.level).join() === "0,2", "rows");
});
check("your level is the last row at or below it", () => {
  const r = levelRows(table);
  ok(currentRow(r, 0) === 0 && currentRow(r, 8) === 0 && currentRow(r, 21) === 20 && currentRow(r, 40) === 24, "current");
});
check("no tables while the database has none, and broken ones are left out", () => {
  ok(passiveTables(null).length === 0 && passiveTables({}).length === 0 && passiveTables({ passiveTables: "x" }).length === 0, "none");
  const bad = [table, null, { key: "a" }, { key: "b", levels: [0, 1], rows: [{ name: "A", values: [1] }] }, { key: "c", levels: [0], rows: [] }];
  ok(passiveTables({ passiveTables: bad }).length === 1, "only the whole one");
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
document.getElementById("out").textContent = summary + "\n\n" + results.join("\n");
