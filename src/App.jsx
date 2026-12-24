import { useEffect, useLayoutEffect, useState } from "react";
import { useApp } from "./store/useApp.js";
import Header from "./components/Header.jsx";
import Atmosphere from "./components/Atmosphere.jsx";
import DbBar from "./components/DbBar.jsx";
import StartScreen from "./components/StartScreen.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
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
import Compare from "./tabs/Compare.jsx";
import Prices from "./tabs/Prices.jsx";
import Scrolls from "./tabs/Scrolls.jsx";
import Admin from "./tabs/Admin.jsx";
import { safeAddress, tabsOf } from "./lib/site.js";
import { useT } from "./i18n/index.jsx";

const VIEWS = { calculator: Calculator, unlucky: Unlucky, pet: Pet, mount: Mount, biology: Biology, craft: Craft, passives: Passives, damage: Damage, hit: Hit, compare: Compare, prices: Prices, scrolls: Scrolls, admin: Admin };
const hashNow = () => location.hash.slice(1);

export default function App() {
  const lang = useApp(s => s.lang);
  const ready = useApp(s => s.boot === "ready");
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // Get the data once, when the page opens: from the copy in this browser and from the database.
  useEffect(() => { useApp.getState().start(); }, []);

  return (
    <>
      <Atmosphere />
      {ready ? <Page /> : <StartScreen />}
    </>
  );
}

// Everything that needs data: nothing in here is rendered before there is some.
function Page() {
  const t = useT();
  const name = useApp(s => s.data.site.name);
  useEffect(() => { document.title = name + ": " + t("app.title"); }, [t, name]);

  // The icon sheet every icon is cut from (.ico i in styles.css), set before the first paint.
  const sheet = safeAddress(useApp(s => s.data.icons.sheet));
  useLayoutEffect(() => { document.documentElement.style.setProperty("--sheet", sheet ? `url("${sheet}")` : "none"); }, [sheet]);

  // On a first visit the pictures load before the offline worker (public/sw.js) is in charge, so it has not kept them:
  // ask for them once more when it takes over.
  const site = useApp(s => s.data.site);
  const logo = safeAddress(site.logo && site.logo.src);
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (!worker) return;
    const again = () => { for (const u of [sheet, logo]) if (u) fetch(u, { mode: "cors", credentials: "omit" }).catch(() => {}); };
    worker.addEventListener("controllerchange", again);
    return () => worker.removeEventListener("controllerchange", again);
  }, [sheet, logo]);

  // The open tab follows the address: #calculator, #unlucky, #pet, #mount, #biology, #craft, #passives, #damage, #hit, #compare, #prices, #scrolls,
  // and #admin (shown in the tabs to admins only). Which of them there are is the site's choice; an address naming
  // another one opens the first.
  const hasDamage = useApp(s => !!s.data.damage);
  const tabs = tabsOf(site, Object.keys(VIEWS), hasDamage);
  const [hash, setHash] = useState(hashNow);
  const tab = hash === "admin" || tabs.includes(hash) ? hash : tabs[0];
  useEffect(() => {
    const onHash = () => setHash(hashNow());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // a tab starts over for another character, so nothing typed or opened for the last one stays on screen
  const character = useApp(s => s.settings.cur);
  const View = VIEWS[tab];
  return (
    <>
      <Header tab={tab} tabs={tabs} />
      <DbBar />
      <main className="view on" id={"view-" + tab}>
        <ErrorBoundary key={tab + ":" + character}><View /></ErrorBoundary>
      </main>
      <footer style={{ padding: "0 20px 28px", color: "var(--mute)", fontSize: 13, maxWidth: "80ch" }}>
        {t("app.footer")}
      </footer>
      <WikiTip />
    </>
  );
}
