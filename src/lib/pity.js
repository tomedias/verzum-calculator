// The "fails until guaranteed" number of each upgrade step. The shared database holds them (table vz_pity)
// and only admins can change them there: an admin's numbers are kept in their browser until they press
// "Save to database". Anyone else can type a number to try it out; it is never saved.

// A step with no guarantee is shown as 0, and typing 0 takes a guarantee away.

// Database rows ({ item, level, fails }) as { item: { level: fails } }. Only steps that have a guarantee
// are kept: a row with 0 means "no guarantee", the same as no row, and rows that make no sense are skipped.
export function pityFromRows(rows) {
  const map = {};
  for (const r of rows || []) {
    if (!r || typeof r.item !== "string" || !r.item) continue;
    const level = Number(r.level), fails = Number(r.fails);
    if (!Number.isInteger(level) || level < 0 || !Number.isInteger(fails) || fails < 1) continue;
    (map[r.item] = map[r.item] || {})[level] = fails;
  }
  return map;
}

// The numbers the maths should use for one item, as { level: fails }. `shared` comes from the database and
// `local` is what was typed for the item but not saved (a visitor's temporary numbers, or an admin's unsaved
// ones); a 0 in `local` hides a shared number.
export function effectivePity(shared, local) {
  return { ...shared, ...local };
}

// What was typed in the box: null when it is empty or not a number (the entry is ignored), the whole number
// of fails when it is at least 1, and 0 (no guarantee) for anything below that.
export function parsePity(text) {
  const s = String(text ?? "").trim();
  if (s === "") return null;
  const n = Math.floor(Number(s));
  if (!Number.isFinite(n)) return null;
  return n >= 1 ? n : 0;
}

// What the box shows for a step: its number of fails, or 0 when it has no guarantee.
export const shownPity = n => (n >= 1 ? n : 0);
