// Mount levelling rules. Pure functions, no React and no DOM.

export const MAX_LEVEL = 30;

// A mount that reaches an evolution level stays there until it is evolved, and evolving is what takes it
// to the next level. So an evolution is part of every level range that starts at or below its level and
// ends above it: nobody can skip it, and nobody pays it without going past that level.
export const evoNeeded = (evo, from, to) => from <= evo.level && to > evo.level;
