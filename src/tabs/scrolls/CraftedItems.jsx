import { useApp } from "../../store/useApp.js";
import { priceOf, lineCost, cheapestRecipe } from "../../lib/bills.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import Chips from "../../components/Chips.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";

// One crafted item with all its recipes; the cheapest is marked as used.
function Recipes({ name, icon, recipes, px }) {
  const t = useT();
  const best = cheapestRecipe(recipes, px);
  return recipes.map((items, i) => {
    const used = items === best.items;
    return (
      <tr key={name + i} className={used ? "" : "row-off"}>
        {i === 0 && <td rowSpan={recipes.length} style={{ opacity: 1 }}><span className="name"><Icon name={icon} size={28} /><b>{name}</b></span></td>}
        <td><Chips items={items} /></td>
        <td className="num"><Yang n={lineCost({ yang: 0, items }, px)} /></td>
        <td>{recipes.length > 1 && used ? <span className="tag">{t("scr.used")}</span> : null}</td>
      </tr>
    );
  });
}

// Read-only: the helpers and books the Passives tab needs are made, not bought.
export default function CraftedItems() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const X = useApp(s => s.data.extra);
  const px = priceOf(settings), B = X.book;
  return (
    <table id="crafted-table">
      <thead><tr><th>{t("scr.item")}</th><th>{t("scr.recipe")}</th><th className="num">{t("common.cost")}</th><th></th></tr></thead>
      <tbody>
        <Recipes px={px} name={n("Concentrated reading (Passive)")} icon="Concentrated reading (Passive)" recipes={X.crp} />
        <Recipes px={px} name={n("Exorcism scroll (Passive)")} icon="Exorcism scroll (Passive)" recipes={X.esp} />
        <Recipes px={px} name={t("crafted.bookM1")} icon="Brave warrior book (M)" recipes={[X.pbooks[0]]} />
        <Recipes px={px} name={t("crafted.bookG1")} icon="Brave warrior book (M)" recipes={[X.pbooks[1]]} />
        <Recipes px={px} name={t("crafted.bookP")} icon="Brave warrior book (M)" recipes={[X.pbooks[2]]} />
        <Recipes px={px} name={t("crafted.profBook")} icon="Fisherman Book" recipes={B.gems.map(g => [["Skill Book Page", B.pages], [g, 1], ["Yang", B.yang]])} />
      </tbody>
    </table>
  );
}
