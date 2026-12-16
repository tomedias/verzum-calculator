import logo from "../assets/logo.svg";
import { useT, LANGUAGES } from "../i18n/index.jsx";
import { useApp } from "../store/useApp.js";

export const TABS = ["calculator", "pet", "mount", "biology", "craft", "passives", "prices", "scrolls"];

export default function Header({ tab }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const canAdmin = useApp(s => s.db.editor && s.db.status === "ok");
  const adminMode = useApp(s => s.db.adminMode);
  return (
    <header className="top">
      <div className="brand">
        <img src={logo} alt="Verzum" width="157" height="38" />
        <div><h1>{t("app.title")}</h1><small>{t("app.fanTool")}</small></div>
      </div>
      <nav className="tabs" aria-label={t("app.sections")}>
        {TABS.map(id => (
          <a key={id} href={"#" + id} id={"tab-" + id} aria-current={tab === id ? "page" : undefined}>{t("tab." + id)}</a>
        ))}
      </nav>
      {canAdmin && (
        <button type="button" id="admin-mode" className={"chip adminmode" + (adminMode ? " on" : "")} aria-pressed={adminMode} title={t(adminMode ? "admin.titleOn" : "admin.titleOff")} onClick={() => useApp.getState().setAdminMode(!adminMode)}>
          {t(adminMode ? "admin.on" : "admin.off")}
        </button>
      )}
      <div className="chips lang" role="group" aria-label={t("app.language")}>
        {Object.entries(LANGUAGES).map(([code, name]) => (
          <button key={code} type="button" className="chip" lang={code} title={name} aria-pressed={lang === code} onClick={() => useApp.getState().setLang(code)}>{code.toUpperCase()}</button>
        ))}
      </div>
    </header>
  );
}
