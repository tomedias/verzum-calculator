// The Passives tab's "what each level gives" tables, from the damage row's passiveTables (scripts/fetch-damage.ps1).
// A table: { key, solo?, levels: [position in PASSIVE_LEVELS], rows: [{ name, names: { pt }, pct, values }] }, with one
// value per listed level.

const isTable = t => !!t && typeof t.key === "string" && Array.isArray(t.levels) && t.levels.length > 0
  && Array.isArray(t.rows) && t.rows.length > 0
  && t.rows.every(r => r && typeof r.name === "string" && Array.isArray(r.values) && r.values.length === t.levels.length);

// The tables that can be shown: none while the database has none, and a broken one is left out.
export function passiveTables(damage) {
  const list = damage && damage.passiveTables;
  return Array.isArray(list) ? list.filter(isTable) : [];
}

// One row per level that gives something new; a level that gives the same as the one shown before it is skipped.
// Returns [{ level, values, changed }], one entry of values and changed per bonus.
export function levelRows(table) {
  const out = [];
  table.levels.forEach((level, i) => {
    const values = table.rows.map(r => r.values[i]), last = out[out.length - 1];
    const changed = values.map((v, k) => !last || v !== last.values[k]);
    if (changed.some(Boolean)) out.push({ level, values, changed });
  });
  return out;
}

// The level of the row that holds at a level: the last one at or below it.
export function currentRow(rows, level) {
  let at = null;
  for (const r of rows) if (r.level <= level) at = r.level;
  return at;
}
