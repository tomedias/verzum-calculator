// How old each shared price is. No React: the Prices tab, the totals panels and the checks in tests/ use it.
//
// data.priceAge holds, per material name ("Gaya" for the Gaya row), what the database says about the price:
//   { at: when it was last saved (milliseconds) or null, checked: true once an editor saved it from the page,
//     false for a starting price, null when the database does not say, by: who saved it (editors only) }
// data.freshness holds the limits: { warnDays, oldDays }.

export const FRESHNESS = { warnDays: 7, oldDays: 30 };
const DAY = 86400000;

// Keeps only sensible limits; anything else falls back to the built-in ones.
export function freshnessFrom(value) {
  const v = value && typeof value === "object" ? value : {};
  const warn = +v.warnDays > 0 ? +v.warnDays : FRESHNESS.warnDays;
  const old = +v.oldDays > 0 ? +v.oldDays : FRESHNESS.oldDays;
  return { warnDays: Math.min(warn, old), oldDays: old };
}

// The rows of vz_prices (with updated_at and, once supabase-price-freshness.sql has run, by_editor), and for
// editors the rows of vz_price_stamps(), into data.priceAge.
export function priceAgeFrom(priceRows, stampRows, gayaRow) {
  const key = name => (name === gayaRow ? "Gaya" : name);
  const out = {};
  for (const r of priceRows) {
    const at = r.updated_at ? Date.parse(r.updated_at) : NaN;
    out[key(r.name)] = { at: Number.isFinite(at) ? at : null, checked: typeof r.by_editor === "boolean" ? r.by_editor : null };
  }
  for (const r of stampRows || []) {
    const a = out[key(r.name)];
    if (a && r.updated_by) a.by = r.updated_by;
  }
  return out;
}

// The state of one price:
//   "local"     changed in this browser and not saved, so its age does not matter
//   "unknown"   no date: the database is off or could not be reached, or the price is not in it
//   "unchecked" a starting price no editor has saved yet
//   "fresh", "aging" (from warnDays) or "old" (past oldDays)
export function ageOf(name, data, settings, now = Date.now()) {
  if (settings.over && name in settings.over) return "local";
  const a = data.priceAge && data.priceAge[name];
  if (!a || a.at === null || a.at === undefined) return "unknown";
  if (a.checked === false) return "unchecked";
  const f = freshnessFrom(data.freshness), days = (now - a.at) / DAY;
  return days > f.oldDays ? "old" : days >= f.warnDays ? "aging" : "fresh";
}

export const isStale = state => state === "old" || state === "unchecked";

const priceOf = (name, settings) => +(name === "Gaya" ? settings.gaya : settings.prices[name]) || 0;

// The names among `names` whose price is set and should not be trusted. A price of 0 changes no total, so it
// is left out; so are names counted twice.
export function stalePrices(names, data, settings, now = Date.now()) {
  return [...new Set(names)].filter(n => priceOf(n, settings) > 0 && isStale(ageOf(n, data, settings, now)));
}

// "3 days ago" / "há 3 dias", in the page's language, from the browser's own wording.
export function ago(at, lang, now = Date.now()) {
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const s = Math.max(0, (now - at) / 1000);
  if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
  const d = Math.floor(s / 86400);
  if (d < 60) return rtf.format(-d, "day");
  if (d < 730) return rtf.format(-Math.floor(d / 30), "month");
  return rtf.format(-Math.floor(d / 365), "year");
}
