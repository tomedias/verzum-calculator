// Works out what the one-off move must write to the database: the settings rows it lacks, and the keys missing
// from the rules and extra rows it has. A value the database already holds is never changed, and prices, items
// and guarantee numbers are never written. `builtIn` and `live` are rows as in src/data/asRows.js.
export function planMove(builtIn, live) {
  const ours = Object.fromEntries(builtIn.settings.map(r => [r.key, r.value]));
  const theirs = Object.fromEntries(live.settings.map(r => [r.key, r.value]));
  const add = builtIn.settings.filter(r => !(r.key in theirs));
  const patch = [];
  const lacks = (have, want) => Object.keys(want).some(k => !(k in (have || {})));

  if ("rules" in theirs) {
    const have = theirs.rules || {}, want = ours.rules;
    if (lacks(have, want) || lacks(have.rules, want.rules))
      patch.push({ key: "rules", value: { ...want, ...have, rules: { ...want.rules, ...have.rules } } });
  }
  if ("extra" in theirs && lacks(theirs.extra, ours.extra)) patch.push({ key: "extra", value: { ...ours.extra, ...theirs.extra } });

  const mine = builtIn.items.map(r => r.name), db = live.items.map(r => r.name);
  const materials = theirs.materials || ours.materials;
  const priced = new Set(live.prices.map(r => r.name));
  const report = [
    ...mine.filter(n => !db.includes(n)).map(n => "Item only in the code: " + n),
    ...db.filter(n => !mine.includes(n)).map(n => "Item only in the database: " + n),
    ...materials.upgrade.concat(materials.extra).filter(n => !priced.has(n)).map(n => "Material with no price row: " + n),
  ];
  return { add, patch, report };
}
