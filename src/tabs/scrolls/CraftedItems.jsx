import { useApp } from "../../store/useApp.js";
import { priceOf, lineCost, cheapestRecipe } from "../../lib/bills.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import Chips from "../../components/Chips.jsx";

// One crafted item with all its recipes; the cheapest is marked as used.
function Recipes({ name, icon, recipes, px }) {
  const best = cheapestRecipe(recipes, px);
  return recipes.map((items, i) => {
    const used = items === best.items;
    return (
      <tr key={name + i} className={used ? "" : "row-off"}>
        {i === 0 && <td rowSpan={recipes.length} style={{ opacity: 1 }}><span className="name"><Icon name={icon} size={28} /><b>{name}</b></span></td>}
        <td><Chips items={items} /></td>
        <td className="num"><Yang n={lineCost({ yang: 0, items }, px)} /></td>
        <td>{recipes.length > 1 && used ? <span className="tag">Used</span> : null}</td>
      </tr>
    );
  });
}

// Read-only: the helpers and books the Passives tab needs are made, not bought.
export default function CraftedItems() {
  const settings = useApp(s => s.settings);
  const X = useApp(s => s.data.extra);
  const px = priceOf(settings), B = X.book;
  return (
    <table id="crafted-table">
      <thead><tr><th>Item</th><th>Recipe</th><th className="num">Cost</th><th></th></tr></thead>
      <tbody>
        <Recipes px={px} name="Concentrated reading (Passive)" icon="Concentrated reading (Passive)" recipes={X.crp} />
        <Recipes px={px} name="Exorcism scroll (Passive)" icon="Exorcism scroll (Passive)" recipes={X.esp} />
        <Recipes px={px} name="Passive book, to M1" icon="Brave warrior book (M)" recipes={[X.pbooks[0]]} />
        <Recipes px={px} name="Passive book, Master to G1" icon="Brave warrior book (M)" recipes={[X.pbooks[1]]} />
        <Recipes px={px} name="Passive book, Grand Master to P" icon="Brave warrior book (M)" recipes={[X.pbooks[2]]} />
        <Recipes px={px} name="Fisherman Book or Mining guide" icon="Fisherman Book" recipes={B.gems.map(g => [["Skill Book Page", B.pages], [g, 1], ["Yang", B.yang]])} />
      </tbody>
    </table>
  );
}
