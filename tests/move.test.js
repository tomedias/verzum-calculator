// Checks for the built-in data as database rows and the one-off move. No test library: see index.html for how to run them.
import { builtInRows } from "../src/data/asRows.js";
import { planMove } from "../tools/move.js";

const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

const B = builtInRows({ logo: "L", sheet: "S" });
const row = (rows, key) => (rows.settings.find(r => r.key === key) || {}).value;
check("built-in rows have every required and optional row", () => {
  for (const k of ["site","scrolls","materials","icons","rules","recipes","extra","names","vnums","damage","damageRecipes"]) ok(row(B, k) !== undefined, k);
  ok(B.items.length === 151 && B.pity.length === 0, "items " + B.items.length);
  ok(row(B, "scrolls").length === 5 && row(B, "materials").upgrade.length === 24 && row(B, "materials").extra.length === 26, "lists");
  ok(row(B, "site").name === "Verzum" && row(B, "site").logo.src === "L" && row(B, "icons").sheet === "S", "site");
  ok(row(B, "site").start.item === "Soul crystal earrings" && row(B, "site").start.picks["3"] === 3, "start");
});
const live = () => ({ prices: [], items: B.items.slice(1), pity: [], settings: [
  { key: "rules", value: { thr: 0.2, rules: { warMax: 5 } } }, { key: "recipes", value: row(B, "recipes") }, { key: "extra", value: { skills: ["mine"] } } ] });
check("the move adds the eight new rows and nothing else", () => {
  const p = planMove(B, live());
  ok(p.add.map(r => r.key).sort().join() === "damage,damageRecipes,icons,materials,names,scrolls,site,vnums", p.add.map(r => r.key).join());
});
check("the move fills missing keys and never changes a value the database has", () => {
  const p = planMove(B, live()), rules = p.patch.find(r => r.key === "rules").value, extra = p.patch.find(r => r.key === "extra").value;
  ok(rules.thr === 0.2 && rules.rules.warMax === 5 && rules.rules.nobleRamp === 0.02, JSON.stringify(rules));
  ok(extra.skills[0] === "mine" && "mount" in extra && "biology" in extra, Object.keys(extra).join());
  ok(!p.patch.some(r => r.key === "recipes"), "recipes untouched");
});
check("the move reports what it leaves alone", () => {
  ok(planMove(B, live()).report.some(l => l.includes(B.items[0].name)), "the item only the code has");
});
check("a second run plans nothing", () => {
  const l = live(), p = planMove(B, l);
  l.settings = l.settings.filter(r => !p.patch.some(x => x.key === r.key)).concat(p.add, p.patch);
  const again = planMove(B, l);
  ok(!again.add.length && !again.patch.length && again.filled.length === 0, JSON.stringify(again));
});

check("the move lists the paths it fills", () => {
  const f = planMove(B, live()).filled;
  ok(f.includes("rules.rules.nobleRamp") && f.includes("extra.mount"), f.join());
  ok(!f.includes("rules.thr") && !f.includes("rules.rules.warMax") && !f.includes("extra.skills"), f.join());
  const want = Object.keys(row(B, "rules").rules).filter(k => k !== "warMax").map(k => "rules.rules." + k)
    .concat(Object.keys(row(B, "extra")).filter(k => k !== "skills").map(k => "extra." + k));
  ok(f.slice().sort().join() === want.sort().join(), f.join());
});
const KEPT = " (the database's value is kept)";
check("the report names the values left alone", () => {
  const r = planMove(B, live()).report;
  for (const path of ["rules.thr", "rules.rules.warMax", "extra.skills"]) ok(r.includes(path + " differs from the code" + KEPT), path + " in " + r.join(" | "));
  ok(!r.some(l => l.startsWith("recipes")), "same recipes");
  const l = live();
  l.settings.find(x => x.key === "recipes").value = row(B, "recipes").slice(1);
  ok(planMove(B, l).report.includes("recipes differs from the code" + KEPT), "other recipes");
});
// the same value with every object's keys in the opposite order, as a database may return it
const reordered = v => (Array.isArray(v) ? v.map(reordered) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reordered(x)])) : v);
const changed = it => ({ ...it, data: { ...it.data, steps: it.data.steps.map((s, i) => (i ? s : { ...s, yang: s.yang + 1 })) } });
check("the report names items whose data differs, whatever the key order", () => {
  const l = live();
  l.items = [{ ...B.items[1], sort: 999, data: reordered(B.items[1].data) }, changed(B.items[2])];
  const lines = planMove(B, l).report.filter(x => x.startsWith("Item data differs"));
  ok(lines.length === 1 && lines[0] === "Item data differs from the code: " + B.items[2].name + KEPT, lines.join(" | "));
});
check("a long list of differing items is cut after 20", () => {
  const l = live();
  l.items = B.items.slice(0, 23).map(changed);
  const line = planMove(B, l).report.find(x => x.startsWith("Item data differs"));
  ok(line === "Item data differs from the code: " + B.items.slice(0, 20).map(x => x.name).join(", ") + " and 3 more" + KEPT, line);
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
