// How the permanent dews, potions, fish and dragon god items are made at the shop, from the game (not on the wiki).
// Kept by hand. The Damage tab pays these instead of a price for the item itself. "Gaya" is priced with the Gaya price.
//
// A permanent dew needs 30 days of the normal dew: one normal dew lasts 20 minutes, so 30 days are 2,160 of them.
// A normal dew costs 1 Plant Chest (5 for Cyan and Grey dew).

const DEWS_30_DAYS = 30 * 24 * 3;   // 20-minute dews in 30 days
// A permanent fish needs 15 days of the normal fish: one fish lasts 10 minutes and costs fishing points
// (2 small, 3 medium or 5 large, by fish), plus 500 Plant Chests and a Sea Goddess's Tear.
const FISH_15_DAYS = 15 * 24 * 6;   // 10-minute fish in 15 days
const fish = (size, per) => ({ yang: 0, items: [["Fishing Point (" + size + ")", FISH_15_DAYS * per], ["Plant Chest", 500], ["Sea Goddess's Tear", 1]] });
const smallFish = fish("Small", 2), mediumFish = fish("Medium", 3), largeFish = fish("Large", 5);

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
  "Vitality Fish (Permanent)": smallFish,
  "Strength Fish (Permanent)": smallFish,
  "Dexterity Fish (Permanent)": smallFish,
  "Intelligence Fish (Permanent)": smallFish,
  "Attack Fish (Permanent)": mediumFish,
  "Monster Fish (Permanent)": mediumFish,
  "Element Resistance Fish (Permanent)": mediumFish,
  "Metin Fish (Permanent)": largeFish,
  "Boss Fish (Permanent)": largeFish,
};

// Items the site leaves out on purpose: a shared price saved for one of them earlier does not bring back its row
// on the Prices tab (see applyShared in store/shared.js).
export const leftOut = [
  "Dragon God Elixir (5% Strength against Metins)",   // the elixirs cannot be bought
  "Dragon God Elixir (5% Strength against Monsters)",
  "Dragon God Elixir (5% Strength against Bosses)",
];
