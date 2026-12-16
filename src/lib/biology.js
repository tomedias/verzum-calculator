// Biologist missions: what finishing them costs when the waiting is skipped. Pure functions, no React and no DOM.
//
// With an elixir a hand-in always succeeds, so a mission of n items is n hand-ins and n elixirs. Every hand-in
// starts a cooldown before the next one; a time remover ends one, so skipping all the waiting takes one remover
// per hand-in except the last.

export const RUBY = "Ruby Gemstone";
export const FORTIFY_YANG = 1000000;   // the biologist shop makes a fortified elixir or remover from 3 normal ones, 3 rubies and 1kk

// The elixir and time remover each kind of mission uses.
export const TOOLS = {
  bio: { elixir: "Researcher's elixir", timer: "Biologist time remover" },
  seon: { elixir: "Fortified researcher's elixir", timer: "Fortified biologist time remover", from: { elixir: "Researcher's elixir", timer: "Biologist time remover" } },
};

const lineCost = (l, px) => (l.yang || 0) + l.items.reduce((s, [n, q]) => s + q * px(n), 0);

// The cheaper way to get one of `name`: buying it, or (for a fortified item) making it at the shop.
// An item with no price set is never "free": it is made instead, when that is possible.
export function oneOf(name, makeFrom, px) {
  const buy = { yang: 0, items: [[name, 1]], made: false };
  if (!makeFrom) return buy;
  const make = { yang: FORTIFY_YANG, items: [[makeFrom, 3], [RUBY, 3]], made: true };
  return px(name) > 0 && lineCost(buy, px) <= lineCost(make, px) ? buy : make;
}

// The cheapest shop offer for a research item. Offers are { yang, items }.
export const cheapestOffer = (offers, px) => offers.slice().sort((a, b) => lineCost(a, px) - lineCost(b, px))[0];

// One mission. opt: { done, timer, event }.
// Returns the hand-ins, the bill lines and the waiting time (minutes) the removers skip or that is left.
export function missionPlan(m, opt, px) {
  const tools = TOOLS[m.npc], from = tools.from || {};
  const tries = Math.max(m.count - (opt.done || 0), 0);
  const waits = m.cd && tries > 0 ? Math.max(tries - 1, 0) : 0;
  const cd = m.npc === "bio" && opt.event ? m.cd / 2 : m.cd;
  const offer = cheapestOffer(m.offers, px);
  const elixir = oneOf(tools.elixir, from.elixir, px), timer = oneOf(tools.timer, from.timer, px);
  const lines = [{ ...offer, mult: tries }, { ...elixir, mult: tries }];
  if (opt.timer) lines.push({ ...timer, mult: waits });
  return { tries, waits, minutes: waits * cd, offer, elixir, timer, lines };
}

// 4530 minutes -> [3, 3, 30]: days, hours, minutes.
export const dhm = min => {
  const m = Math.round(min);
  return [Math.floor(m / 1440), Math.floor((m % 1440) / 60), m % 60];
};
