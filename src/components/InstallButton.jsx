import { useSyncExternalStore } from "react";
import { useT } from "../i18n/index.jsx";

// Chrome and Edge fire "beforeinstallprompt" when the site can be installed as an app, often before React
// has drawn anything, so the event is caught here, when this module loads, and kept until the button is clicked.
let prompt = null;
const listeners = new Set();
const set = value => { prompt = value; listeners.forEach(fn => fn()); };
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); set(e); });
  window.addEventListener("appinstalled", () => set(null));
}
const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };

// "Install app" in the header: shown only while the browser offers to install the site, so never inside the installed app.
export default function InstallButton() {
  const t = useT();
  const offer = useSyncExternalStore(subscribe, () => prompt, () => null);
  if (!offer) return null;
  const install = async () => {
    offer.prompt();
    await offer.userChoice;
    set(null);   // a prompt can be shown only once; the browser sends a fresh one if the person may still install
  };
  return <button type="button" className="chip install" title={t("app.installHint")} onClick={install}>{t("app.install")}</button>;
}
