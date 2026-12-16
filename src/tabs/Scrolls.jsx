import Rules from "./scrolls/Rules.jsx";
import ScrollRecipes from "./scrolls/ScrollRecipes.jsx";
import CraftedItems from "./scrolls/CraftedItems.jsx";
import Backup from "./scrolls/Backup.jsx";
import { useT } from "../i18n/index.jsx";

export default function Scrolls() {
  const t = useT();
  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("scr.title")}</h2>
      <p className="intro mute">{t("scr.intro")}</p>
      <section className="card pad" style={{ marginBottom: 16 }}>
        <h3 style={{ fontSize: 20, marginBottom: 10 }}>{t("scr.rules")}</h3>
        <Rules />
      </section>
      <section className="card">
        <h2>{t("scr.costOne")}</h2>
        <div className="scrollx" style={{ marginTop: 8 }}><ScrollRecipes /></div>
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>{t("scr.crafted")}</h2>
        <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" }}>{t("scr.craftedHelp")}</p>
        <div className="scrollx"><CraftedItems /></div>
      </section>
      <section className="card pad" style={{ marginTop: 16 }}>
        <h3 style={{ fontSize: 20, marginBottom: 6 }}>{t("scr.backup")}</h3>
        <Backup />
      </section>
    </>
  );
}
