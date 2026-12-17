// Adding up items and Yang into a bill. Used by the Pet, Passives and Scrolls tabs.
// A "line" is { yang, items: [[name, quantity], ...], mult? }.

// Returns a function giving the price of one piece of anything, from the current settings.
export function priceOf(settings) {
  return n =>
    n === "Yang" ? 1
    : n === "Gaya" ? (+settings.gaya || 0)
    : n === "Blessing scroll" ? (+settings.rules.bless || 0)
    : (+settings.prices[n] || 0);
}

export function bill(lines, px) {
  const b = { yang: 0, need: {}, mat: 0 };
  for (const l of lines) {
    const k = l.mult === undefined ? 1 : l.mult;
    b.yang += k * (l.yang || 0);
    for (const [n, q] of l.items) b.need[n] = (b.need[n] || 0) + k * q;
  }
  for (const n in b.need) b.mat += b.need[n] * px(n);
  b.total = b.yang + b.mat;
  return b;
}

export const lineCost = (l, px) => (l.yang || 0) + l.items.reduce((s, [n, q]) => s + q * px(n), 0);

export const cheapestRecipe = (recipes, px) =>
  recipes.map(items => ({ yang: 0, items })).sort((a, b) => lineCost(a, px) - lineCost(b, px))[0];

// Passive skill levels: 1-20, M1-M10, G1-G10, P.
export const PASSIVE_LEVELS = Array.from({ length: 20 }, (_, k) => String(k + 1)).concat(
  Array.from({ length: 10 }, (_, k) => "M" + (k + 1)),
  Array.from({ length: 10 }, (_, k) => "G" + (k + 1)),
  ["P"]
);

// Readings needed to go from level index f to level index t.
export const readings = (f, t) => {
  let n = 0;
  for (let i = f; i < t; i++) n += i < 20 ? 1 : i - 19;
  return n;
};

// One book passive (Leadership, Brave warrior, Dragon God's Warrior, Champion of the dungeons) from level index f to t:
// one book per read, of the grade the read is in, plus a Concentrated reading and an Exorcism scroll per read
// (the passive ones, or the normal ones for Leadership), so no read fails. X: the `extra` data.
export function bookPassiveLines(p, f, t, X, px) {
  const books = X.pbooks.map(items => ({ yang: 0, items }));
  const perGrade = [0, 0, 0];
  for (let i = f; i < t; i++) perGrade[i < 20 ? 0 : i < 30 ? 1 : 2] += i < 20 ? 1 : i - 19;
  const total = perGrade[0] + perGrade[1] + perGrade[2], out = [];
  perGrade.forEach((count, g) => { if (count) out.push({ mult: count, ...books[g] }); });
  if (total) {
    const helpers = p.helper === "normal"
      ? [{ yang: 0, items: [["Concentrated reading", 1]] }, { yang: 0, items: [["Exorcism scroll", 1]] }]
      : [cheapestRecipe(X.crp, px), cheapestRecipe(X.esp, px)];
    helpers.forEach(h => out.push({ mult: total, ...h }));
  }
  return out;
}
