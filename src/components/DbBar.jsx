import { useApp } from "../store/useApp.js";
import { copyDate } from "./Freshness.jsx";
import { useT } from "../i18n/index.jsx";

// The strip under the header. It only shows up when something needs saying: the shared data is loading, or could not
// be reached and the page shows the copy kept in this browser.
export default function DbBar() {
  const t = useT();
  const lang = useApp(s => s.lang);
  const db = useApp(s => s.db);

  let body = null;
  if (db.status === "loading") {
    body = <><span className="dot" /><span>{t("db.loading")}</span></>;
  } else if (db.status === "error") {
    body = <>
      <span className="dot bad" />
      <span>{t("db.unreachable", { date: copyDate(db.dataAt, lang) })}</span>
      <button type="button" className="btn" id="db-retry" onClick={useApp.getState().refreshShared}>{t("db.retry")}</button>
    </>;
  }
  if (!body) return null;

  return <div className="dbbar on" id="db-bar">{body}</div>;
}
