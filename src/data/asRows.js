// The built-in game data in the shape of the database rows: { prices, settings, items, pity }.
// `assets` holds the addresses of the logo and the icon sheet, which are different in the page and in the database.
import { mats, xmats, scrolls, defaults, extra } from "./defaults.js";
import { items } from "./items.js";
import { icons, spriteCols } from "./icons.js";
import { vnums } from "./vnums.js";
import { damage } from "./damage.js";
import { recipes, leftOut } from "./damageRecipes.js";
import namesPt from "../i18n/names.pt.js";
import { GAYA_ROW, toDbItem } from "../store/shared.js";

export function builtInRows(assets) {
  const allm = mats.concat(xmats);
  const start = defaults.sel.item;
  const prices = [{ name: GAYA_ROW, price: defaults.gaya }]
    .concat(Object.entries({ ...defaults.prices, ...defaults.xprices }).map(([name, price]) => ({ name, price })));
  const settings = {
    site: {
      name: "Verzum",
      logo: { src: assets.logo, width: 157, height: 38 },
      tabs: ["calculator", "unlucky", "pet", "mount", "biology", "craft", "passives", "damage", "hit", "prices", "scrolls"],
      languages: ["en", "pt"],
      start: { item: start, picks: defaults.plans[start].picks },
      wiki: { tips: true, images: "https://images.verzum.to/" },
    },
    scrolls,
    materials: { upgrade: mats, extra: xmats },
    icons: { sheet: assets.sheet, cols: spriteCols, cells: icons },
    rules: { rules: defaults.rules, thr: defaults.thr },
    recipes: defaults.recipes,
    extra,
    names: { pt: namesPt },
    vnums,
    damage,
    damageRecipes: { recipes, leftOut },
  };
  return {
    prices,
    settings: Object.entries(settings).map(([key, value]) => ({ key, value })),
    items: items.map((it, i) => ({ name: it.n, sort: i * 10, data: toDbItem(it, allm) })),
    pity: [],   // guarantee numbers only come from the database
  };
}
