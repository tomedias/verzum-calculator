// Built-in names and starting values. The site uses the database first; this is the fallback.

// Materials used by equipment upgrades, in the order item steps refer to them.
export const mats = [
  "Amber Gemstone",
  "Blood-red pearl",
  "Blue pearl",
  "Citrine Gemstone",
  "Clam",
  "Demon's ashes",
  "Dragon Claw and Scale",
  "Elemental bloom",
  "Emerald Gemstone",
  "Equipment Ticket",
  "Fencing pamphlet",
  "Finger bones",
  "Flame stone",
  "Gold yarn",
  "Ice flame stone",
  "Mithril",
  "Multicoloured Pearl",
  "Orc club",
  "Prismatic Pearl",
  "Ruby Gemstone",
  "Spider legs",
  "Unknown talisman",
  "White pearl",
  "Stone of the blacksmith"
];

// Extra priced items for pets, mounts, passives and tools. They continue the numbering after `mats`.
export const xmats = [
  "Skill Book Page",
  "Ebisu Scroll",
  "Vulcanus Scroll",
  "Young Companion book",
  "Wild Companion book",
  "Valiant Companion book",
  "Companion skill book (Normal)",
  "Companion skill book (Legendary)",
  "Enchant item",
  "Flame of the Dragon",
  "Season Token",
  "Passive Skill Book (M)",
  "Passive Skill Book (G)",
  "Passive Skill Book (P)",
  "Concentrated reading",
  "Exorcism scroll",
  "Soul stone",
  "Zen bean",
  "Horse medal",
  "Horse medal (Advanced)",
  "Horse medal (Professional)",
  "Researcher's elixir",
  "Biologist time remover",
  "Fortified researcher's elixir",
  "Fortified biologist time remover",
  "Cor Draconis"
];

// The five upgrade scrolls, in the order the maths uses them.
export const scrolls = ["Blessing Scroll", "Scroll of War", "Blacksmith Handbook", "Noble Scroll", "Magic Stone"];

// The day the built-in prices below were last set. Shown when the shared database cannot be reached, so visitors
// know how old the fallback prices are: change it whenever the prices below are updated.
export const PRICES_AS_OF = "2026-12-16";

// Starting prices, rules, scroll recipes and the first selection.
export const defaults = {
  "prices": {
    "Amber Gemstone": 14000000,
    "Blood-red pearl": 95000000,
    "Blue pearl": 95000000,
    "Citrine Gemstone": 8000000,
    "Clam": 4500000,
    "Demon's ashes": 370000000,
    "Dragon Claw and Scale": 530000000,
    "Elemental bloom": 7500000,
    "Emerald Gemstone": 9000000,
    "Equipment Ticket": 20000000,
    "Fencing pamphlet": 400000000,
    "Finger bones": 400000000,
    "Flame stone": 4500000000,
    "Gold yarn": 630000000,
    "Ice flame stone": 4700000000,
    "Mithril": 190000000,
    "Multicoloured Pearl": 420000000,
    "Orc club": 190000000,
    "Prismatic Pearl": 350000000,
    "Ruby Gemstone": 9500000,
    "Spider legs": 290000000,
    "Unknown talisman": 130000000,
    "White pearl": 95000000,
    "Stone of the blacksmith": 14000000
  },
  "gaya": 18500000,
  "recipes": [
    {"s": 1, "opts": [[["Citrine Gemstone", 20], ["Gaya", 10], ["Yang", 7500000]], [["Emerald Gemstone", 25], ["Gaya", 10], ["Yang", 7500000]]]},
    {"s": 2, "opts": [[["Ruby Gemstone", 3], ["Gaya", 5], ["Yang", 5000000]], [["Amber Gemstone", 5], ["Gaya", 5], ["Yang", 5000000]]]},
    {"s": 3, "opts": [[["Emerald Gemstone", 5], ["Stone of the blacksmith", 1], ["Gaya", 10], ["Yang", 20000000]], [["Citrine Gemstone", 3], ["Stone of the blacksmith", 1], ["Gaya", 10], ["Yang", 20000000]]]},
    {"s": 4, "opts": [[["Amber Gemstone", 15], ["Stone of the blacksmith", 4], ["Gaya", 20], ["Yang", 35000000]], [["Ruby Gemstone", 10], ["Stone of the blacksmith", 4], ["Gaya", 20], ["Yang", 35000000]]]}
  ],
  "rules": {
    "bless": 0,
    "warMax": 3,
    "warP": 1,
    "hb": 0.1,
    "nobleMax": 75,
    "nobleRamp": 0.02,
    "magicPity": true
  },
  "thr": 0.1,
  "sel": {
    "item": "Soul crystal earrings",
    "frm": 0,
    "to": 9,
    "evo": false
  },
  "plans": {
    "Soul crystal earrings": {"picks": {"0": 1, "1": 1, "2": 1, "3": 3, "4": 3, "5": 3, "6": 3, "7": 3, "8": 3}}
  },
  "xprices": {
    "Skill Book Page": 550000,
    "Ebisu Scroll": 5000000,
    "Vulcanus Scroll": 15000000,
    "Young Companion book": 40000000,
    "Wild Companion book": 50000000,
    "Valiant Companion book": 90000000,
    "Companion skill book (Normal)": 120000000,
    "Companion skill book (Legendary)": 250000000,
    "Enchant item": 65000000,
    "Flame of the Dragon": 40000000,
    "Season Token": 330000000,
    "Passive Skill Book (M)": 20000000,
    "Passive Skill Book (G)": 72000000,
    "Passive Skill Book (P)": 350000000,
    "Concentrated reading": 5000000,
    "Exorcism scroll": 3000000,
    "Soul stone": 5000000,
    "Zen bean": 600000
  }
};

// Pet, mount, passive and tool data.
export const extra = {
  "tools": [
    {
      "key": "rod",
      "name": "Fishing rod",
      "icon": "Fishing pole +0",
      "steps": [{"yang": 1000000, "items": [["Emerald Gemstone", 2]], "p": 1.0}, {"yang": 2000000, "items": [["Emerald Gemstone", 3]], "p": 1.0}, {"yang": 5000000, "items": [["Emerald Gemstone", 5]], "p": 1.0}, {"yang": 10000000, "items": [["Citrine Gemstone", 5], ["Orc club", 2], ["Unknown talisman", 2], ["Spider legs", 2]], "p": 1.0}, {"yang": 15000000, "items": [["Citrine Gemstone", 7]], "p": 1.0}, {"yang": 25000000, "items": [["Citrine Gemstone", 10]], "p": 1.0}, {"yang": 45000000, "items": [["Amber Gemstone", 15], ["Finger bones", 2], ["Demon's ashes", 2], ["Dragon Claw and Scale", 2]], "p": 1.0}, {"yang": 75000000, "items": [["Amber Gemstone", 25]], "p": 1.0}, {"yang": 100000000, "items": [["Ruby Gemstone", 35], ["Dragon Claw and Scale", 3], ["Gold yarn", 2]], "p": 1.0}],
      "need": ["50", "100", "150", "300", "500", "850", "1,300", "1,850", "2,500", "Max level"],
      "needLabel": "Catches needed",
      "scroll": "Ebisu Scroll"
    },
    {
      "key": "pick",
      "name": "Pickaxe",
      "icon": "Pickaxe +0",
      "steps": [{"yang": 1000000, "items": [["Emerald Gemstone", 2]], "p": 1.0}, {"yang": 2000000, "items": [["Emerald Gemstone", 3]], "p": 1.0}, {"yang": 5000000, "items": [["Emerald Gemstone", 5]], "p": 1.0}, {"yang": 10000000, "items": [["Citrine Gemstone", 5], ["Orc club", 2], ["Unknown talisman", 2], ["Spider legs", 2]], "p": 1.0}, {"yang": 15000000, "items": [["Citrine Gemstone", 7]], "p": 1.0}, {"yang": 25000000, "items": [["Citrine Gemstone", 10]], "p": 1.0}, {"yang": 45000000, "items": [["Amber Gemstone", 15], ["Finger bones", 2], ["Demon's ashes", 2], ["Dragon Claw and Scale", 2]], "p": 1.0}, {"yang": 75000000, "items": [["Amber Gemstone", 25]], "p": 1.0}, {"yang": 100000000, "items": [["Ruby Gemstone", 35], ["Dragon Claw and Scale", 3], ["Gold yarn", 2]], "p": 1.0}],
      "need": ["300", "600", "900", "1,800", "3,300", "5,500", "8,000", "11,000", "15,000", "Max level"],
      "needLabel": "Mining needed",
      "scroll": "Vulcanus Scroll"
    }
  ],
  "evo": [
    {
      "name": "1. (Lv. 40)",
      "yang": 50000000,
      "items": [["Citrine Gemstone", 50], ["Orc club", 5], ["Unknown talisman", 5], ["Spider legs", 5], ["Young Companion book", 10], ["Multicoloured Pearl", 5]]
    },
    {
      "name": "2. (Lv. 80)",
      "yang": 150000000,
      "items": [["Amber Gemstone", 125], ["Finger bones", 10], ["Demon's ashes", 10], ["Dragon Claw and Scale", 10], ["Wild Companion book", 10], ["Multicoloured Pearl", 10]]
    },
    {
      "name": "3. (Lv. 100)",
      "yang": 500000000,
      "items": [["Ruby Gemstone", 250], ["Gold yarn", 15], ["Flame stone", 15], ["Ice flame stone", 15], ["Prismatic Pearl", 15], ["Valiant Companion book", 10]]
    }
  ],
  "skills": [
    {
      "name": "Monster Power",
      "levels": [{"value": "0.5%", "yang": 5000000, "items": [["Emerald Gemstone", 1]]}, {"value": "1%", "yang": 1000000, "items": []}, {"value": "1.5%", "yang": 1000000, "items": []}, {"value": "2%", "yang": 2000000, "items": []}, {"value": "2.5%", "yang": 2000000, "items": []}, {"value": "3%", "yang": 2000000, "items": [["Emerald Gemstone", 1]]}, {"value": "3.5%", "yang": 3000000, "items": [["Emerald Gemstone", 2]]}, {"value": "4%", "yang": 3000000, "items": [["Emerald Gemstone", 3], ["Companion skill book (Normal)", 1]]}, {"value": "4.5%", "yang": 5000000, "items": [["Emerald Gemstone", 5], ["Companion skill book (Normal)", 1]]}, {"value": "5%", "yang": 5000000, "items": [["Emerald Gemstone", 5], ["Companion skill book (Normal)", 1]]}],
      "unlock": 1,
      "bonus": "Strength against monsters"
    },
    {
      "name": "Critical Chance",
      "levels": [{"value": "1%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1]]}, {"value": "2%", "yang": 5000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "3%", "yang": 5000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "4%", "yang": 10000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "5%", "yang": 10000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "6%", "yang": 10000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "7%", "yang": 15000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "8%", "yang": 15000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "9%", "yang": 15000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "10%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 15]]}],
      "unlock": 40,
      "bonus": "Chance of critical hit"
    },
    {
      "name": "Metin Power",
      "levels": [{"value": "1%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Dragon Claw and Scale", 1]]}, {"value": "2%", "yang": 15000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5], ["Amber Gemstone", 5]]}, {"value": "3%", "yang": 15000000, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5], ["Amber Gemstone", 5]]}, {"value": "4%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "5%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "6%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "7%", "yang": 25000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Finger bones", 4]]}, {"value": "8%", "yang": 25000000, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Finger bones", 4]]}, {"value": "9%", "yang": 30000000, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Dragon Claw and Scale", 2], ["Finger bones", 3]]}, {"value": "10%", "yang": 35000000, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 15], ["Dragon Claw and Scale", 3], ["Demon's ashes", 2], ["Finger bones", 5]]}],
      "unlock": 60,
      "bonus": "Strength against Metin stones"
    },
    {
      "name": "Power against Half-Humans",
      "levels": [{"value": "1%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Gold yarn", 1]]}, {"value": "2%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Orc club", 2], ["Unknown talisman", 2]]}, {"value": "3%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Spider legs", 2], ["Finger bones", 1]]}, {"value": "4%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "5%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "6%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "7%", "yang": 40000000, "items": [["Companion skill book (Normal)", 1], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "8%", "yang": 40000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "9%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 15], ["Gold yarn", 2], ["Dragon Claw and Scale", 2], ["Finger bones", 4]]}, {"value": "10%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 20], ["Gold yarn", 3], ["Dragon Claw and Scale", 2], ["Finger bones", 6]]}],
      "unlock": 70,
      "bonus": "Strong against Half Humans"
    },
    {
      "name": "Melee Block",
      "levels": [{"value": "1%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Gold yarn", 1]]}, {"value": "2%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Orc club", 2], ["Unknown talisman", 2]]}, {"value": "3%", "yang": 20000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Spider legs", 2], ["Finger bones", 1]]}, {"value": "4%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "5%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "6%", "yang": 30000000, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "7%", "yang": 40000000, "items": [["Companion skill book (Normal)", 1], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "8%", "yang": 40000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "9%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 15], ["Gold yarn", 2], ["Dragon Claw and Scale", 2], ["Finger bones", 4]]}, {"value": "10%", "yang": 50000000, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 20], ["Gold yarn", 3], ["Dragon Claw and Scale", 2], ["Finger bones", 6]]}],
      "unlock": 80,
      "bonus": "Chance to Block physical attacks"
    },
    {
      "name": "Power against Razador and Nemere",
      "levels": [{"value": "2%", "yang": 150000000, "items": [["Companion skill book (Legendary)", 2], ["Flame stone", 1], ["Ice flame stone", 1]]}, {"value": "4%", "yang": 50000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 25], ["Demon's ashes", 4], ["Dragon Claw and Scale", 4]]}, {"value": "6%", "yang": 50000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 25], ["Demon's ashes", 4], ["Dragon Claw and Scale", 4]]}, {"value": "8%", "yang": 60000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "10%", "yang": 60000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "12%", "yang": 60000000, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "14%", "yang": 70000000, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 30], ["Gold yarn", 4], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "16%", "yang": 70000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 30], ["Gold yarn", 4], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "18%", "yang": 85000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 40], ["Gold yarn", 4], ["Flame stone", 4], ["Ice flame stone", 4]]}, {"value": "20%", "yang": 100000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 50], ["Gold yarn", 5], ["Flame stone", 5], ["Ice flame stone", 5]]}],
      "unlock": 90,
      "bonus": "Power against Razador and Nemere"
    },
    {
      "name": "Magic and Melee Power",
      "levels": [{"value": "1%", "yang": 250000000, "items": [["Companion skill book (Legendary)", 3], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "2%", "yang": 65000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "3%", "yang": 65000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "4%", "yang": 80000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "5%", "yang": 80000000, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "6%", "yang": 80000000, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "7%", "yang": 90000000, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 40], ["Gold yarn", 5], ["Flame stone", 3], ["Ice flame stone", 3]]}, {"value": "8%", "yang": 90000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 40], ["Gold yarn", 5], ["Flame stone", 3], ["Ice flame stone", 3]]}, {"value": "9%", "yang": 110000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 50], ["Gold yarn", 6], ["Flame stone", 5], ["Ice flame stone", 5]]}, {"value": "10%", "yang": 140000000, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 65], ["Gold yarn", 7], ["Flame stone", 7], ["Ice flame stone", 7]]}],
      "unlock": 105,
      "bonus": "Magic/melee attack"
    }
  ],
  "skins": [
    {
      "name": "Monkey",
      "bonus": "Strength against monsters +2%",
      "kills": [3, "Ape lord"],
      "limit": 55,
      "yang": 2500000,
      "items": [["Emerald Gemstone", 3]]
    },
    {
      "name": "Orc",
      "bonus": "Strength against Metin stones +2%",
      "kills": [5, "Cursed stone orc"],
      "limit": 74,
      "yang": 10000000,
      "items": [["Citrine Gemstone", 5]]
    },
    {
      "name": "Mystic",
      "bonus": "Strength against bosses +2%",
      "kills": [5, "Dark-ghost leader"],
      "limit": 74,
      "yang": 20000000,
      "items": [["Citrine Gemstone", 25], ["Orc club", 3], ["Unknown talisman", 3]]
    },
    {
      "name": "Spider",
      "bonus": "Chance for an extra ingot drop +5%",
      "kills": [10, "Spider baroness"],
      "limit": 79,
      "yang": 50000000,
      "items": [["Citrine Gemstone", 50], ["Orc club", 5], ["Unknown talisman", 5], ["Spider legs", 5]]
    },
    {
      "name": "Death reaper",
      "bonus": "Strength against monsters +3%",
      "kills": [20, "Death reaper"],
      "limit": 89,
      "yang": 150000000,
      "items": [["Amber Gemstone", 50], ["Finger bones", 10], ["Spider legs", 10], ["Clam", 100]]
    },
    {
      "name": "Azrael",
      "bonus": "Strength against Metin stones +3%",
      "kills": [40, "Azrael"],
      "limit": 89,
      "yang": 250000000,
      "items": [["Amber Gemstone", 75], ["Demon's ashes", 10], ["Finger bones", 10], ["Clam", 250]]
    },
    {
      "name": "Dragon",
      "bonus": "Strength against bosses +3%",
      "kills": [50, "Beran-setaou"],
      "limit": 100,
      "yang": 350000000,
      "items": [["Amber Gemstone", 150], ["Dragon Claw and Scale", 20], ["Blessing scroll", 2500], ["Equipment Ticket", 5]]
    },
    {
      "name": "Mini executioner",
      "bonus": "Magic/melee attack +3%",
      "kills": [50, "Blue death"],
      "limit": 100,
      "yang": 500000000,
      "items": [["Amber Gemstone", 125], ["Ruby Gemstone", 125], ["Multicoloured Pearl", 15], ["Enchant item", 30000]]
    },
    {
      "name": "Gnoll",
      "bonus": "Strength in dungeons +3%",
      "kills": [75, "Supreme gnoll guard (Dungeon)"],
      "limit": 105,
      "yang": 1000000000,
      "items": [["Ruby Gemstone", 350], ["Gold yarn", 20], ["Prismatic Pearl", 20], ["Mithril", 35], ["Flame of the Dragon", 25]]
    },
    {
      "name": "Triton",
      "bonus": "Strong against Half Humans +5%",
      "kills": [75, "Triton (Dungeon)"],
      "limit": 105,
      "yang": 1000000000,
      "items": [["Ruby Gemstone", 350], ["Gold yarn", 20], ["Prismatic Pearl", 20], ["Mithril", 35], ["Flame of the Dragon", 25]]
    },
    {
      "name": "Razador",
      "bonus": "Critical attack bonus +5%",
      "kills": [125, "Razador"],
      "limit": 105,
      "yang": 3000000000,
      "items": [["Ruby Gemstone", 1000], ["Flame stone", 30], ["Prismatic Pearl", 30], ["Mithril", 50], ["Flame of the Dragon", 50]]
    },
    {
      "name": "Nemere",
      "bonus": "Magic/melee attack +5%",
      "kills": [125, "Nemere"],
      "limit": 105,
      "yang": 3000000000,
      "items": [["Ruby Gemstone", 1000], ["Ice flame stone", 30], ["Prismatic Pearl", 30], ["Mithril", 50], ["Flame of the Dragon", 50]]
    },
    {
      "name": "Little Blue Dragon",
      "bonus": "Chance for double drop from monsters +2%",
      "kills": null,
      "limit": null,
      "yang": 1000000000,
      "items": [["Season Token", 75], ["Citrine Gemstone", 25], ["Amber Gemstone", 50], ["Ruby Gemstone", 100]]
    }
  ],
  "book": {
    "pages": 50,
    "yang": 250000,
    "gems": [
      "Emerald Gemstone",
      "Citrine Gemstone"
    ]
  },
  "passive": [
    {
      "key": "fish",
      "name": "Fishing skill",
      "book": "Fisherman Book"
    },
    {
      "key": "mine",
      "name": "Mining skill",
      "book": "Mining guide"
    }
  ],
  "passives4": [
    {
      "key": "lead",
      "name": "Leadership",
      "icon": "Sun zi art of war",
      "helper": "normal"
    },
    {
      "key": "brave",
      "name": "Brave warrior",
      "icon": "Brave warrior book (M)",
      "helper": "passive"
    },
    {
      "key": "dragon",
      "name": "Dragon God's Warrior",
      "icon": "Dragon God's Warrior book (M)",
      "helper": "passive"
    },
    {
      "key": "champ",
      "name": "Champion of the dungeons",
      "icon": "Champion of the dungeons book (M)",
      "helper": "passive"
    }
  ],
  "pbooks": [
    [
      ["Passive Skill Book (M)", 1],
      ["Skill Book Page", 35]
    ],
    [
      ["Passive Skill Book (G)", 1],
      ["Skill Book Page", 50],
      ["Exorcism scroll", 1],
      ["Concentrated reading", 1]
    ],
    [
      ["Passive Skill Book (P)", 1],
      ["Skill Book Page", 75],
      ["Soul stone", 1],
      ["Zen bean", 5]
    ]
  ],
  "crp": [
    [
      ["Skill Book Page", 75]
    ],
    [
      ["Concentrated reading", 1],
      ["Skill Book Page", 25]
    ],
    [
      ["Concentrated reading", 1],
      ["Citrine Gemstone", 1]
    ]
  ],
  "esp": [
    [
      ["Skill Book Page", 75]
    ],
    [
      ["Exorcism scroll", 1],
      ["Skill Book Page", 25]
    ],
    [
      ["Exorcism scroll", 1],
      ["Citrine Gemstone", 1]
    ]
  ],
  "mount": {
    "levels": [
      ["Horse medal", 5],
      ["Horse medal", 5],
      ["Horse medal", 5],
      ["Horse medal", 5],
      ["Horse medal", 5],
      ["Horse medal", 10],
      ["Horse medal", 10],
      ["Horse medal", 10],
      ["Horse medal", 10],
      ["Horse medal", 10],
      ["Horse medal", 15],
      ["Horse medal", 15],
      ["Horse medal", 15],
      ["Horse medal", 15],
      ["Horse medal", 15],
      ["Horse medal (Advanced)", 10],
      ["Horse medal (Advanced)", 10],
      ["Horse medal (Advanced)", 10],
      ["Horse medal (Advanced)", 10],
      ["Horse medal (Advanced)", 10],
      ["Horse medal (Advanced)", 20],
      ["Horse medal (Advanced)", 20],
      ["Horse medal (Advanced)", 20],
      ["Horse medal (Advanced)", 20],
      ["Horse medal (Advanced)", 20],
      ["Horse medal (Professional)", 35],
      ["Horse medal (Professional)", 35],
      ["Horse medal (Professional)", 40],
      ["Horse medal (Professional)", 40]
    ],
    "evo": [
      {"name": "1. (Lv. 10)", "level": 10, "items": [["Citrine Gemstone", 50], ["Orc club", 5], ["Unknown talisman", 5], ["Spider legs", 5], ["Young Companion book", 10], ["Multicoloured Pearl", 5]], "yang": 50000000.0},
      {"name": "2. (Lv. 20)", "level": 20, "items": [["Amber Gemstone", 125], ["Finger bones", 10], ["Demon's ashes", 10], ["Dragon Claw and Scale", 10], ["Wild Companion book", 10], ["Multicoloured Pearl", 10]], "yang": 150000000.0},
      {"name": "3. (Lv. 25)", "level": 25, "items": [["Ruby Gemstone", 250], ["Gold yarn", 15], ["Flame stone", 15], ["Ice flame stone", 15], ["Prismatic Pearl", 15], ["Valiant Companion book", 10]], "yang": 500000000.0},
      {"name": "4. (Lv. 29)", "level": 29, "items": [["Ruby Gemstone", 350], ["Gold yarn", 20], ["Flame stone", 20], ["Ice flame stone", 20], ["Prismatic Pearl", 20], ["Valiant Companion book", 10]], "yang": 750000000.0}
    ],
    "skills": [
      {"name": "Monster Power", "unlock": 1, "bonus": "Strength against monsters", "levels": [{"value": "0.5%", "yang": 5000000.0, "items": [["Emerald Gemstone", 1]]}, {"value": "1%", "yang": 1000000.0, "items": []}, {"value": "1.5%", "yang": 1000000.0, "items": []}, {"value": "2%", "yang": 2000000.0, "items": []}, {"value": "2.5%", "yang": 2000000.0, "items": []}, {"value": "3%", "yang": 2000000.0, "items": [["Emerald Gemstone", 1]]}, {"value": "3.5%", "yang": 3000000.0, "items": [["Emerald Gemstone", 2]]}, {"value": "4%", "yang": 3000000.0, "items": [["Emerald Gemstone", 3], ["Companion skill book (Normal)", 1]]}, {"value": "4.5%", "yang": 5000000.0, "items": [["Emerald Gemstone", 5], ["Companion skill book (Normal)", 1]]}, {"value": "5%", "yang": 5000000.0, "items": [["Emerald Gemstone", 5], ["Companion skill book (Normal)", 1]]}]},
      {"name": "Piercing Chance", "unlock": 5, "bonus": "Chance for piercing Hits", "levels": [{"value": "1%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1]]}, {"value": "2%", "yang": 5000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "3%", "yang": 5000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "4%", "yang": 10000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "5%", "yang": 10000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "6%", "yang": 10000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5]]}, {"value": "7%", "yang": 15000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "8%", "yang": 15000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "9%", "yang": 15000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 10]]}, {"value": "10%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 15]]}]},
      {"name": "Boss Power", "unlock": 11, "bonus": "Strength against bosses", "levels": [{"value": "1%", "yang": 50000000.0, "items": [["Companion skill book (Normal)", 2], ["Dragon Claw and Scale", 1]]}, {"value": "2%", "yang": 15000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5], ["Amber Gemstone", 5]]}, {"value": "3%", "yang": 15000000.0, "items": [["Companion skill book (Normal)", 1], ["Citrine Gemstone", 5], ["Amber Gemstone", 5]]}, {"value": "4%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "5%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "6%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Orc club", 1], ["Unknown talisman", 1], ["Spider legs", 1]]}, {"value": "7%", "yang": 25000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Finger bones", 4]]}, {"value": "8%", "yang": 25000000.0, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Finger bones", 4]]}, {"value": "9%", "yang": 30000000.0, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 10], ["Demon's ashes", 2], ["Dragon Claw and Scale", 2], ["Finger bones", 3]]}, {"value": "10%", "yang": 35000000.0, "items": [["Companion skill book (Normal)", 2], ["Amber Gemstone", 15], ["Dragon Claw and Scale", 3], ["Demon's ashes", 2], ["Finger bones", 5]]}]},
      {"name": "Defense against Half-Humans", "unlock": 16, "bonus": "Defense against Half-humans", "levels": [{"value": "0.5%", "yang": 50000000.0, "items": [["Companion skill book (Normal)", 2], ["Gold yarn", 1]]}, {"value": "1%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Orc club", 2], ["Unknown talisman", 2]]}, {"value": "1.5%", "yang": 20000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Citrine Gemstone", 3], ["Spider legs", 2], ["Finger bones", 1]]}, {"value": "2%", "yang": 30000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "2.5%", "yang": 30000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "3%", "yang": 30000000.0, "items": [["Companion skill book (Normal)", 1], ["Amber Gemstone", 7], ["Dragon Claw and Scale", 1], ["Finger bones", 1]]}, {"value": "3.5%", "yang": 40000000.0, "items": [["Companion skill book (Normal)", 1], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "4%", "yang": 40000000.0, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 10], ["Dragon Claw and Scale", 2], ["Gold yarn", 1], ["Finger bones", 3]]}, {"value": "4.5%", "yang": 50000000.0, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 15], ["Gold yarn", 2], ["Dragon Claw and Scale", 2], ["Finger bones", 4]]}, {"value": "5%", "yang": 50000000.0, "items": [["Companion skill book (Normal)", 2], ["Ruby Gemstone", 20], ["Gold yarn", 3], ["Dragon Claw and Scale", 2], ["Finger bones", 6]]}]},
      {"name": "Elemental Power", "unlock": 25, "bonus": "Strength against all elements", "levels": [{"value": "1%", "yang": 150000000.0, "items": [["Companion skill book (Legendary)", 2], ["Flame stone", 1], ["Ice flame stone", 1]]}, {"value": "2%", "yang": 50000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 25], ["Demon's ashes", 4], ["Dragon Claw and Scale", 4]]}, {"value": "3%", "yang": 50000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 25], ["Demon's ashes", 4], ["Dragon Claw and Scale", 4]]}, {"value": "4%", "yang": 60000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "5%", "yang": 60000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "6%", "yang": 60000000.0, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "7%", "yang": 70000000.0, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 30], ["Gold yarn", 4], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "8%", "yang": 70000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 30], ["Gold yarn", 4], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "9%", "yang": 85000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 40], ["Gold yarn", 4], ["Flame stone", 4], ["Ice flame stone", 4]]}, {"value": "10%", "yang": 100000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 50], ["Gold yarn", 5], ["Flame stone", 5], ["Ice flame stone", 5]]}]},
      {"name": "Critical Damage", "unlock": 30, "bonus": "Critical attack bonus", "levels": [{"value": "1%", "yang": 250000000.0, "items": [["Companion skill book (Legendary)", 3], ["Flame stone", 2], ["Ice flame stone", 2]]}, {"value": "2%", "yang": 65000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "3%", "yang": 65000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 30], ["Demon's ashes", 5], ["Dragon Claw and Scale", 5]]}, {"value": "4%", "yang": 80000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "5%", "yang": 80000000.0, "items": [["Companion skill book (Legendary)", 1], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "6%", "yang": 80000000.0, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 40], ["Demon's ashes", 6], ["Dragon Claw and Scale", 6]]}, {"value": "7%", "yang": 90000000.0, "items": [["Companion skill book (Legendary)", 2], ["Ruby Gemstone", 40], ["Gold yarn", 5], ["Flame stone", 3], ["Ice flame stone", 3]]}, {"value": "8%", "yang": 90000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 40], ["Gold yarn", 5], ["Flame stone", 3], ["Ice flame stone", 3]]}, {"value": "9%", "yang": 110000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 50], ["Gold yarn", 6], ["Flame stone", 5], ["Ice flame stone", 5]]}, {"value": "10%", "yang": 140000000.0, "items": [["Companion skill book (Legendary)", 3], ["Ruby Gemstone", 65], ["Gold yarn", 7], ["Flame stone", 7], ["Ice flame stone", 7]]}]}
    ]
  },
  "biology": [
    {"npc": "bio", "level": 30, "item": "Orc tooth", "count": 10, "cd": 0, "offers": [{"yang": 50000, "items": [["Emerald Gemstone", 1]]}, {"yang": 50000, "items": [["Citrine Gemstone", 1]]}], "reward": ["Movement Speed +10%", "Strength against monsters +3%"]},
    {"npc": "bio", "level": 40, "item": "Curse book", "count": 15, "cd": 10, "offers": [{"yang": 50000, "items": [["Emerald Gemstone", 1]]}, {"yang": 50000, "items": [["Citrine Gemstone", 1]]}], "reward": ["Attack Speed +5%", "Strength against Metin stones +3%"]},
    {"npc": "bio", "level": 50, "item": "Demon's keepsake", "count": 15, "cd": 20, "offers": [{"yang": 50000, "items": [["Citrine Gemstone", 2]]}], "reward": ["Defence +60", "Strength against bosses +3%"]},
    {"npc": "bio", "level": 60, "item": "Ice marble", "count": 20, "cd": 30, "offers": [{"yang": 100000, "items": [["Citrine Gemstone", 3]]}], "reward": ["Attack Value +50"]},
    {"npc": "bio", "level": 70, "item": "Zelkova branch", "count": 25, "cd": 30, "offers": [{"yang": 100000, "items": [["Amber Gemstone", 3]]}], "reward": ["Defense against monsters +10%", "Strength against monsters +3%"]},
    {"npc": "bio", "level": 80, "item": "Tugyi's tablet", "count": 30, "cd": 30, "offers": [{"yang": 100000, "items": [["Amber Gemstone", 4]]}], "reward": ["Attack Value +10%"]},
    {"npc": "bio", "level": 85, "item": "Red ghost tree branch", "count": 40, "cd": 60, "offers": [{"yang": 200000, "items": [["Amber Gemstone", 4]]}], "reward": ["Defense against all races +10%", "Strength against Metin stones +3%"]},
    {"npc": "bio", "level": 90, "item": "Leaders' notes", "count": 50, "cd": 60, "offers": [{"yang": 200000, "items": [["Amber Gemstone", 5]]}], "reward": ["Strength against all races +8%", "Strength against bosses +3%"]},
    {"npc": "seon", "level": 92, "item": "Jewel of Resentment", "count": 15, "cd": 120, "offers": [{"yang": 500000, "items": [["Amber Gemstone", 7]]}], "reward": ["Max. HP +1000", "Attack Value +50"]},
    {"npc": "seon", "level": 94, "item": "Jewels of Wisdom", "count": 20, "cd": 180, "offers": [{"yang": 500000, "items": [["Ruby Gemstone", 5]]}], "reward": ["Max. HP +1000", "Attack Value +60"]},
    {"npc": "seon", "level": 96, "item": "Gnoll Armour", "count": 25, "cd": 180, "offers": [{"yang": 1500000, "items": [["Ruby Gemstone", 7]]}], "reward": ["Strength in dungeons +5%"]},
    {"npc": "seon", "level": 98, "item": "Triton Scale", "count": 30, "cd": 180, "offers": [{"yang": 1500000, "items": [["Ruby Gemstone", 7]]}], "reward": ["Strength against Razador and Nemere +20%"]},
    {"npc": "seon", "level": 100, "item": "Scorched emerald", "count": 35, "cd": 240, "offers": [{"yang": 3500000, "items": [["Ruby Gemstone", 9]]}], "reward": ["Strength against Metin stones +5%", "Strong against Half Humans +5%"]},
    {"npc": "seon", "level": 102, "item": "Frozen emerald", "count": 40, "cd": 240, "offers": [{"yang": 3500000, "items": [["Ruby Gemstone", 9]]}], "reward": ["Strength against bosses +5%", "Defense against Half-humans +5%"]}
  ]
};
