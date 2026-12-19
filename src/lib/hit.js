// The Hit damage page: an estimate of one hit on a target, following the original Metin2 order of the calculation.
// Verzum may differ (its boss, Metin and dungeon bonuses are its own). Monster strength also works on bosses and Metin
// stones (confirmed in game); a switch covers what is not known: whether the bonus groups multiply or add up.
// Pure functions, no React and no DOM.
//
// 1. attack: the character window's range, plus any extra attack value to try, × (1 + magic/melee attack)
// 2. × race × monsters × bosses (on a boss) or Metin stones (on a Metin) × dungeons (inside one) × element
// 3. − the target's defence (a piercing hit ignores it); never below 1
// 4. × (1 + average damage − the target's resistance), or skill damage for skills
// 5. a critical hit: × 2 × (1 + critical attack bonus)
// The chances of critical and piercing hits are lowered by the target's resistances to them.

export const HIT_DEFAULTS = {
  atkMin: 0, atkMax: 0, extraAtk: 0, mmAttack: 0,
  monsters: 0, bosses: 0, metins: 0, dungeons: 0, race: 0,
  element: 0, allElements: 0,
  critChance: 0, critBonus: 0, pierceChance: 0,
  avgDamage: 0, skillDamage: 0, mode: "normal",
  target: "boss", inDungeon: false,
  defence: 0, elementRes: 0, avgRes: 0, skillRes: 0, critRes: 0, pierceRes: 0,
  stack: "multiply",
};

const clamp01 = v => Math.min(1, Math.max(0, v));

// The bonuses that apply to this target, as [key, percent] (key names the step in the breakdown).
function targetBonuses(o) {
  const list = [["race", o.race]];
  list.push(["monsters", o.monsters]);   // monster strength works on bosses and Metin stones too (confirmed in game)
  if (o.target === "boss") list.push(["bosses", o.bosses]);
  if (o.target === "metin") list.push(["metins", o.metins]);
  if (o.inDungeon) list.push(["dungeons", o.dungeons]);
  list.push(["element", o.element + o.allElements - o.elementRes]);
  return list.filter(([, v]) => v);
}

// o: HIT_DEFAULTS with the player's values. Returns { normal, crit, pierce, critPierce: { min, max, avg },
// expected: the average hit counting the chances, chances: { crit, pierce }, steps: the breakdown on the average attack }.
export function hitDamage(input) {
  const o = { ...HIT_DEFAULTS, ...input };
  const bonuses = targetBonuses(o);
  const factor = o.stack === "add"
    ? 1 + bonuses.reduce((s, [, v]) => s + v, 0) / 100
    : bonuses.reduce((f, [, v]) => f * (1 + v / 100), 1);
  const dmgPct = o.mode === "skill" ? o.skillDamage - o.skillRes : o.avgDamage - o.avgRes;
  const critMult = 2 * (1 + o.critBonus / 100);

  const one = (atk, crit, pierce) => {
    let d = (atk + o.extraAtk) * (1 + o.mmAttack / 100) * factor;
    if (!pierce) d -= o.defence;
    d = Math.max(1, d) * (1 + dmgPct / 100);
    if (crit) d *= critMult;
    return Math.max(1, d);
  };
  const range = (crit, pierce) => {
    const lo = one(o.atkMin, crit, pierce), hi = one(Math.max(o.atkMax, o.atkMin), crit, pierce);
    return { min: lo, max: hi, avg: (lo + hi) / 2 };
  };
  const normal = range(false, false), crit = range(true, false), pierce = range(false, true), critPierce = range(true, true);
  const c = clamp01((o.critChance - o.critRes) / 100), p = clamp01((o.pierceChance - o.pierceRes) / 100);
  const expected = (1 - c) * (1 - p) * normal.avg + c * (1 - p) * crit.avg + (1 - c) * p * pierce.avg + c * p * critPierce.avg;

  // the breakdown, on the average attack
  const steps = [];
  let v = (o.atkMin + Math.max(o.atkMax, o.atkMin)) / 2;
  steps.push({ key: "attack", value: v });
  if (o.extraAtk) steps.push({ key: "extraAtk", value: (v += o.extraAtk), pct: null, add: o.extraAtk });
  if (o.mmAttack) steps.push({ key: "mmAttack", value: (v *= 1 + o.mmAttack / 100), pct: o.mmAttack });
  if (o.stack === "add" && bonuses.length) steps.push({ key: "together", value: (v *= factor), pct: (factor - 1) * 100 });
  else for (const [k, b] of bonuses) steps.push({ key: k, value: (v *= 1 + b / 100), pct: b });
  if (o.defence) steps.push({ key: "defence", value: (v = Math.max(1, v - o.defence)), add: -o.defence });
  if (dmgPct) steps.push({ key: o.mode === "skill" ? "skillDamage" : "avgDamage", value: (v *= 1 + dmgPct / 100), pct: dmgPct });
  return { normal, crit, pierce, critPierce, expected, chances: { crit: c, pierce: p }, steps };
}
