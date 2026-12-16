// Crafting: what making an item costs, from the materials it takes, the Yang fee and the success chance.
// Pure functions, no React and no DOM.
//
// Every try takes the materials and the fee, whether it succeeds or not, so on average one finished item
// takes 1 / chance tries.

// opt: { rows: [[name, quantity], ...], yang, chance (0-1), count }.
// Returns the expected number of tries and the bill lines for them.
export function craftPlan(opt) {
  const count = Math.max(+opt.count || 0, 0);
  const chance = +opt.chance > 0 && +opt.chance <= 1 ? +opt.chance : 1;
  const items = (opt.rows || []).filter(([n, q]) => n && +q > 0).map(([n, q]) => [n, +q]);
  const tries = count / chance;
  const yang = Math.max(+opt.yang || 0, 0);
  const lines = tries > 0 && (yang || items.length) ? [{ yang, items, mult: tries }] : [];
  return { tries, chance, lines };
}
