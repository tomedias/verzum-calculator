// Works out what the one-off move must write to the database: the settings rows it lacks, and the keys missing
// from the rules and extra rows it has. A value the database already holds is never changed, and prices, items
// and guarantee numbers are never written. `builtIn` and `live` are rows as in src/data/asRows.js.
// Returns { add, patch, filled, report }: `filled` is the paths of the keys the patches fill in, and `report`
// is what differs and is left as it is.

// Equal values, whatever order the objects' keys are in (the database may return them reordered).
const same = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  return Object.keys({ ...a, ...b }).every(k => same(a[k], b[k]));
};
const KEPT = " (the database's value is kept)";

export function planMove(builtIn, live) {
  const ours = Object.fromEntries(builtIn.settings.map(r => [r.key, r.value]));
  const theirs = Object.fromEntries(live.settings.map(r => [r.key, r.value]));
  const add = builtIn.settings.filter(r => !(r.key in theirs));
  const patch = [], filled = [], left = [];

  // notes the keys of `want` that `have` lacks, and those it holds with another value
  const compare = (have, want, path, skip) => {
    for (const k of Object.keys(want)) {
      if (k === skip) continue;
      if (!(k in have)) filled.push(path + k);
      else if (!same(have[k], want[k])) left.push(path + k + " differs from the code" + KEPT);
    }
  };
  if ("rules" in theirs) {
    const have = theirs.rules || {}, want = ours.rules, before = filled.length;
    compare(have, want, "rules.", "rules");
    compare(have.rules || {}, want.rules, "rules.rules.");
    if (filled.length > before) patch.push({ key: "rules", value: { ...want, ...have, rules: { ...want.rules, ...have.rules } } });
  }
  if ("extra" in theirs) {
    const have = theirs.extra || {}, before = filled.length;
    compare(have, ours.extra, "extra.");
    if (filled.length > before) patch.push({ key: "extra", value: { ...ours.extra, ...have } });
  }
  if ("recipes" in theirs && !same(theirs.recipes, ours.recipes)) left.push("recipes differs from the code" + KEPT);

  const mine = builtIn.items.map(r => r.name), db = live.items.map(r => r.name);
  const dbData = Object.fromEntries(live.items.map(r => [r.name, r.data]));
  const differing = builtIn.items.filter(r => r.name in dbData && !same(r.data, dbData[r.name])).map(r => r.name);
  if (differing.length) {
    const more = differing.length > 20 ? " and " + (differing.length - 20) + " more" : "";
    left.push("Item data differs from the code: " + differing.slice(0, 20).join(", ") + more + KEPT);
  }
  const materials = theirs.materials || ours.materials;
  const priced = new Set(live.prices.map(r => r.name));
  const report = [
    ...left,
    ...mine.filter(n => !db.includes(n)).map(n => "Item only in the code: " + n),
    ...db.filter(n => !mine.includes(n)).map(n => "Item only in the database: " + n),
    ...materials.upgrade.concat(materials.extra).filter(n => !priced.has(n)).map(n => "Material with no price row: " + n),
  ];
  return { add, patch, filled, report };
}
