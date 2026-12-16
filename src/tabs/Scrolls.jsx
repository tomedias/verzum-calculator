import Rules from "./scrolls/Rules.jsx";
import ScrollRecipes from "./scrolls/ScrollRecipes.jsx";
import CraftedItems from "./scrolls/CraftedItems.jsx";
import Backup from "./scrolls/Backup.jsx";

export default function Scrolls() {
  return (
    <>
      <h2 style={{ fontSize: 28 }}>Scrolls and rules</h2>
      <p className="intro mute">How each scroll behaves and what it costs to craft. The cheaper recipe is used unless you type your own price for a scroll.</p>
      <section className="card pad" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 20, marginBottom: 10 }}>Rules</h3>
        <Rules />
      </section>
      <section className="card">
        <h2>Cost of one scroll</h2>
        <div className="scrollx" style={{ marginTop: 8 }}><ScrollRecipes /></div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>Crafted items for passives</h2>
        <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" }}>These are crafted, not bought, so they have no price of their own. Each is costed from its ingredients on the Prices tab; where there are several recipes the cheapest one is used.</p>
        <div className="scrollx"><CraftedItems /></div>
      </section>
      <section className="card pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 20, marginBottom: 6 }}>Save and restore</h3>
        <Backup />
      </section>
    </>
  );
}
