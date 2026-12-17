// Checks for the Damage tab (lib/damage/, data/damage.js). No test library: see index.html for how to run them.
import { damage } from "../src/data/damage.js";

const SECTIONS = ["monsters", "metins", "bosses", "dungeons"];
const results = [];
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const near = (got, want, tol, what) => { if (!(Math.abs(got - want) <= (tol ?? 1e-9))) throw new Error((what ? what + ": " : "") + "got " + got + ", wanted " + want); };
const check = (name, fn) => { try { fn(); results.push("PASS  " + name); } catch (e) { results.push("FAIL  " + name + ": " + e.message); } };

// ----- the generated data
check("damage data has every part", () => {
  for (const k of ["passives", "sets", "rank", "buffi", "guild", "temporary"]) ok(k in damage, k);
});
check("passive tables have 41 levels and never fall", () => {
  for (const [key, secs] of Object.entries(damage.passives)) for (const [sec, arr] of Object.entries(secs)) {
    ok(SECTIONS.includes(sec), sec); ok(arr.length === 41, key + " " + arr.length);
    for (let i = 1; i < 41; i++) ok(arr[i] >= arr[i - 1], key + " falls at " + i);
  }
});
check("brave warrior gives 10% Metin at P and 2% at level 1", () => {
  ok(damage.passives.brave.metins[40] === 10 && damage.passives.brave.metins[0] === 2, "values");
});
check("rank: Heroic 3%, Divine 5% monsters", () => {
  ok(damage.rank[0].gain.monsters === 3 && damage.rank[1].gain.monsters === 5, "rank");
});
check("buffi has 3 full and 3 Gaya items, one of each per section", () => {
  ok(damage.buffi.length === 6, "count");
  for (const s of ["monsters", "metins", "bosses"]) ok(damage.buffi.filter(b => b.section === s).length === 2, s);
});
check("guild tables have 5 rising levels per section", () => {
  for (const s of SECTIONS) { const a = damage.guild[s]; ok(a.length === 5 && a[4] >= a[0], s); }
});

const failed = results.filter(r => r.startsWith("FAIL")).length;
const summary = (results.length - failed) + " passed, " + failed + " failed";
document.title = failed ? "FAILED: " + summary : "OK: " + summary;
const out = document.getElementById("out");
out.textContent = results.join("\n") + "\n\n" + summary;
if (failed) out.className = "fail";
