import { useApp } from "../store/useApp.js";
import { useT } from "../i18n/index.jsx";

// The strip under the header. It only shows up when something needs saying: the shared data is loading or
// could not be reached, or the database is still empty.
export default function DbBar() {
  const t = useT();
  const db = useApp(s => s.db);
  const { refreshShared, seedShared } = useApp.getState();
  const note = db.note && db.note.where === "bar" ? db.note : null;

  if (!db.on) return null;

  let body = null;
  if (db.status === "loading") {
    body = <><span className="dot" /><span>{t("db.loading")}</span></>;
  } else if (db.status === "error") {
    body = <>
      <span className="dot bad" />
      <span>{t("db.unreachable")}</span>
      <button type="button" className="btn" id="db-retry" onClick={refreshShared}>{t("db.retry")}</button>
    </>;
  } else if (db.empty) {
    body = db.editor ? <>
      <span style={{ color: "var(--warn)" }}>{t("db.empty")}</span>
      <button type="button" className="btn" id="db-seed" onClick={seedShared}>{t("db.fill")}</button>
    </> : (
      <span style={{ color: "var(--warn)" }}>{t("db.emptyAnon")}</span>
    );
  }
  if (!body && !note) return null;

  return (
    <div className="dbbar on" id="db-bar">
      {body}
      {note && <span style={{ color: note.bad ? "var(--bad)" : "var(--good)" }}>{t(note.key, note.vars)}</span>}
    </div>
  );
}
