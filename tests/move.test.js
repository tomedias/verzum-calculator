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
  ok(!again.add.length && !again.patch.length, JSON.stringify(again));
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
