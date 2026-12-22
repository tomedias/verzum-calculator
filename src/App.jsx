import { useEffect, useLayoutEffect, useState } from "react";
import { useApp } from "./store/useApp.js";
import Header from "./components/Header.jsx";
import Atmosphere from "./components/Atmosphere.jsx";
import DbBar from "./components/DbBar.jsx";
import WikiTip from "./components/WikiTip.jsx";
import Calculator from "./tabs/calculator/Calculator.jsx";
import Unlucky from "./tabs/unlucky/Unlucky.jsx";
import Pet from "./tabs/Pet.jsx";
import Mount from "./tabs/Mount.jsx";
import Biology from "./tabs/Biology.jsx";
import Craft from "./tabs/Craft.jsx";
import Passives from "./tabs/Passives.jsx";
import Damage from "./tabs/damage/Damage.jsx";
import Hit from "./tabs/Hit.jsx";
import Prices from "./tabs/Prices.jsx";
import Scrolls from "./tabs/Scrolls.jsx";
import Admin from "./tabs/Admin.jsx";
import { safeAddress, tabsOf } from "./lib/site.js";
import { useT } from "./i18n/index.jsx";

const VIEWS = { calculator: Calculator, unlucky: Unlucky, pet: Pet, mount: Mount, biology: Biology, craft: Craft, passives: Passives, damage: Damage, hit: Hit, prices: Prices, scrolls: Scrolls, admin: Admin };
const hashNow = () => location.hash.slice(1);

export default function App() {
  const t = useT();
  const lang = useApp(s => s.lang);
  const name = useApp(s => s.data.site.name);
  useEffect(() => { document.documentElement.lang = lang; document.title = name + ": " + t("app.title"); }, [lang, t, name]);

  // The icon sheet every icon is cut from (.ico i in styles.css), set before the first paint.
  const sheet = safeAddress(useApp(s => s.data.icons.sheet));
  useLayoutEffect(() => { document.documentElement.style.setProperty("--sheet", sheet ? `url("${sheet}")` : "none"); }, [sheet]);

  // The open tab follows the address: #calculator, #unlucky, #pet, #mount, #biology, #craft, #passives, #damage, #hit, #prices, #scrolls,
  // and #admin (shown in the tabs to admins only). Which of them there are is the site's choice; an address naming
  // another one opens the first.
  const site = useApp(s => s.data.site);
  const hasDamage = useApp(s => !!s.data.damage);
  const tabs = tabsOf(site, Object.keys(VIEWS), hasDamage);
  const [hash, setHash] = useState(hashNow);
  const tab = hash === "admin" || tabs.includes(hash) ? hash : tabs[0];
  useEffect(() => {
    const onHash = () => setHash(hashNow());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Fetch the shared data once, when the page opens.
  useEffect(() => { useApp.getState().loadShared(); }, []);

  const View = VIEWS[tab];
  return (
    <>
      <Atmosphere />
      <Header tab={tab} tabs={tabs} />
      <DbBar />
      <main className="view on" id={"view-" + tab}>
        <View />
      </main>
      <footer style={{ padding: "0 20px 28px", color: "var(--mute)", fontSize: 13, maxWidth: "80ch" }}>
        {t("app.footer")}
      </footer>
      <WikiTip />
    </>
  );
}
