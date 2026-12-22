import { useApp } from "../store/useApp.js";
import { useT } from "../i18n/index.jsx";

// Shown instead of the page while there is no data: loading, or why there is nothing to show. "Loading…" fades in a
// moment late (.start-wait in styles.css), so a start from the copy in this browser does not flash it.
export default function StartScreen() {
  const t = useT();
  const boot = useApp(s => s.boot);
  return (
    <main className="view on start" id="start"><div role="status">
      {boot === "starting" && <p className="mute start-wait">{t("start.loading")}</p>}
      {boot === "unreachable" && <>
        <p>{t("start.unreachable")}</p>
        <button type="button" className="btn" id="start-retry" onClick={() => useApp.getState().start()}>{t("db.retry")}</button>
      </>}
      {boot === "notSetUp" && <p>{t("start.notSetUp")}</p>}
    </div></main>
  );
}
