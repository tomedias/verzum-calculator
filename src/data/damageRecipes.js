// How the permanent dews, potions and dragon god items are made at the shop, from the game (not on the wiki).
// Kept by hand. The Damage tab pays these instead of a price for the item itself. "Gaya" is priced with the Gaya price.
//
// A permanent dew needs 30 days of the normal dew: one normal dew lasts 20 minutes, so 30 days are 2,160 of them.
// A normal dew costs 1 Plant Chest (5 for Cyan and Grey dew).

const DEWS_30_DAYS = 30 * 24 * 3;   // 20-minute dews in 30 days

const make = (yang, chests) => ({ yang, items: [["Plant Chest", chests], ["Gold Herb", 1], ["Gaya", 50]] });

const dew = make(150000000, DEWS_30_DAYS);          // Red, Pink, Yellow, Green, Blue and White dew
const strongDew = make(500000000, DEWS_30_DAYS * 5); // Cyan and Grey dew
const potion = make(150000000, 1500);                // Green and Purple potion
const dragonGod = make(150000000, 2500);             // every dragon god item, Critical strike and Piercing strike

export const recipes = {
  "Red dew (Permanent)": dew,
  "Pink dew (Permanent)": dew,
  "Yellow dew (Permanent)": dew,
  "Green dew (Permanent)": dew,
  "Blue dew (Permanent)": dew,
  "White dew (Permanent)": dew,
  "Cyan dew (Permanent)": strongDew,
  "Grey dew (Permanent)": strongDew,
  "Green potion (Permanent)": potion,
  "Purple potion (Permanent)": potion,
  "Dragon god life": dragonGod,
  "Dragon god attack": dragonGod,
  "Dragon god defence": dragonGod,
  "Dragon god intelligence": dragonGod,
  "Critical strike": dragonGod,
  "Piercing strike": dragonGod,
};
