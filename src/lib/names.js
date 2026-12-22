// Names of items, materials, scrolls, skills and bonuses in another language.

// `names` is one language's map from the English name, or undefined when the language has none (English: the data is
// already in English). Unknown names stay as they are. Also copes with "X (PvP)", "X / Y" (several items) and bonuses
// such as "Strength against monsters +2%".
export function translateName(names, name) {
  if (!names || typeof name !== "string") return name;
  if (names[name]) return names[name];
  if (name.includes(" / ")) return name.split(" / ").map(x => translateName(names, x)).join(" / ");
  const m = name.match(/^(.*?)( \(PvP\)| [+-]?\d[\d.,]*%?)$/);
  return m && names[m[1]] ? names[m[1]] + m[2] : name;
}
