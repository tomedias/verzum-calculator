import { useT, LANGUAGES } from "../i18n/index.jsx";
import { useApp } from "../store/useApp.js";
import { safeAddress, languagesOf } from "../lib/site.js";
import Account from "./Account.jsx";
import Characters from "./Characters.jsx";
import InstallButton from "./InstallButton.jsx";

// tabs: the ones the site offers (App works them out).
export default function Header({ tab, tabs }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const admin = useApp(s => s.db.admin);
  const site = useApp(s => s.data.site);
  const logo = safeAddress(site.logo && site.logo.src);
  return (
    <header className="top">
      <div className="brand">
        {logo && <img src={logo} alt={site.name} width={site.logo.width} height={site.logo.height} />}
        <div><h1>{t("app.title")}</h1><small>{t("app.fanTool")}</small></div>
      </div>
      <nav className="tabs" aria-label={t("app.sections")}>
        {(admin || tab === "admin" ? [...tabs, "admin"] : tabs).map(id => (
          <a key={id} href={"#" + id} id={"tab-" + id} aria-current={tab === id ? "page" : undefined}>{t("tab." + id)}</a>
        ))}
      </nav>
      <div className="topright">
        <InstallButton />
        <Characters />
        <Account />
        <div className="chips lang" role="group" aria-label={t("app.language")}>
          {languagesOf(site, Object.keys(LANGUAGES)).map(code => (
            <button key={code} type="button" className="chip" lang={code} title={LANGUAGES[code]} aria-pressed={lang === code} onClick={() => useApp.getState().setLang(code)}>{code.toUpperCase()}</button>
          ))}
        </div>
      </div>
    </header>
  );
}
