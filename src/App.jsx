import { useEffect, useState } from "react";
import { useApp } from "./store/useApp.js";
import Header, { TABS } from "./components/Header.jsx";
import DbBar from "./components/DbBar.jsx";
import Calculator from "./tabs/calculator/Calculator.jsx";
import Pet from "./tabs/Pet.jsx";
import Passives from "./tabs/Passives.jsx";
import Prices from "./tabs/Prices.jsx";
import Scrolls from "./tabs/Scrolls.jsx";

const VIEWS = { calculator: Calculator, pet: Pet, passives: Passives, prices: Prices, scrolls: Scrolls };
const tabFromHash = () => (TABS.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : "calculator");

export default function App() {
  // The open tab follows the address: #calculator, #pet, #passives, #prices, #scrolls.
  const [tab, setTab] = useState(tabFromHash);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Fetch the shared data once, when the page opens.
  useEffect(() => { useApp.getState().loadShared(); }, []);

  const View = VIEWS[tab];
  return (
    <>
      <Header tab={tab} />
      <DbBar />
      <main className="view on" id={"view-" + tab}>
        <View />
      </main>
      <footer style={{ padding: "0 20px 28px", color: "var(--mute)", fontSize: 13, maxWidth: "80ch" }}>
        Unofficial fan-made tool, not affiliated with Verzum. Item data and icons come from the Verzum wiki; the Verzum name and logo belong to their owners.
      </footer>
    </>
  );
}
