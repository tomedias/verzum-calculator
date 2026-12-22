// The order of an object's keys, made explicit. Postgres `jsonb` does not keep the order an object was written in, so
// wherever an order is shown or saved it must not come from the object itself.

// The keys in the order the database gives them back: shorter ones first, then alphabetical.
export const dbKeys = o => Object.keys(o).sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));

// A copy of the object with `keys` first, in that order, then any others as they came.
export const inOrder = (o, keys) => ({ ...Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]])), ...o });
