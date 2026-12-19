import logo from "../assets/logo.svg";
import { useT, LANGUAGES } from "../i18n/index.jsx";
import { useApp } from "../store/useApp.js";
import Account from "./Account.jsx";
import InstallButton from "./InstallButton.jsx";

export const TABS = ["calculator", "unlucky", "pet", "mount", "biology", "craft", "passives", "damage", "hit", "prices", "scrolls", "admin"];

export default function Header({ tab }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const admin = useApp(s => s.db.admin);
  return (
    <header className="top">
      <div className="brand">
        <img src={logo} alt="Verzum" width="157" height="38" />
        <div><h1>{t("app.title")}</h1><small>{t("app.fanTool")}</small></div>
      </div>
      <nav className="tabs" aria-label={t("app.sections")}>
        {TABS.filter(id => id !== "admin" || admin || tab === "admin").map(id => (
          <a key={id} href={"#" + id} id={"tab-" + id} aria-current={tab === id ? "page" : undefined}>{t("tab." + id)}</a>
        ))}
      </nav>
      <div className="topright">
        <InstallButton />
        <Account />
        <div className="chips lang" role="group" aria-label={t("app.language")}>
          {Object.entries(LANGUAGES).map(([code, name]) => (
            <button key={code} type="button" className="chip" lang={code} title={name} aria-pressed={lang === code} onClick={() => useApp.getState().setLang(code)}>{code.toUpperCase()}</button>
          ))}
        </div>
      </div>
    </header>
  );
}
