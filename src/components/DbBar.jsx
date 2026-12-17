import { useState } from "react";
import { useApp } from "../store/useApp.js";
import { useT, Rich } from "../i18n/index.jsx";

// The strip under the header: where the data comes from, editor sign-in, refresh.
export default function DbBar() {
  const t = useT();
  const db = useApp(s => s.db);
  const hasLocal = useApp(s => Object.keys(s.settings.over).length > 0 || s.settings.localCfg || Object.keys(s.settings.overPity).length > 0);
  const { signIn, signOut, refreshShared, discardLocal, seedShared, saveLocal } = useApp.getState();
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!db.on) return null;

  const submit = async () => {
    if (await signIn(email.trim(), password)) { setFormOpen(false); setPassword(""); }
  };

  let body;
  if (db.status === "loading") {
    body = <><span className="dot" /><span>{t("db.loading")}</span></>;
  } else if (db.status === "error") {
    body = <>
      <span className="dot bad" />
      <span>{t("db.unreachable")}</span>
      <button type="button" className="btn" id="db-retry" onClick={refreshShared}>{t("db.retry")}</button>
    </>;
  } else {
    body = <>
      <span className="dot ok" />
      {db.session ? <>
        <span><Rich text={t(!db.editor ? "db.signedInOther" : db.admin ? "db.signedInAdmin" : "db.signedInEditor", { email: db.session.email })} /></span>
        <button type="button" className="btn" id="db-out" onClick={signOut}>{t("db.signOut")}</button>
      </> : <>
        <span>{t("db.source")}</span>
        {formOpen ? <>
          <label htmlFor="db-email" className="mute">{t("db.email")} <input id="db-email" type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label htmlFor="db-pass" className="mute">{t("db.password")} <input id="db-pass" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => { if (e.key === "Enter") submit(); }} /></label>
          <button type="button" className="btn" id="db-in" onClick={submit}>{t("db.signIn")}</button>
        </> : (
          <button type="button" className="btn" id="db-open" onClick={() => { setFormOpen(true); useApp.setState(s => ({ db: { ...s.db, note: null } })); }}>{t("db.openSignIn")}</button>
        )}
      </>}
      {db.empty && (db.editor ? <>
        <span style={{ color: "var(--warn)" }}>{t("db.empty")}</span>
        <button type="button" className="btn" id="db-seed" onClick={seedShared}>{t("db.fill")}</button>
      </> : (
        <span style={{ color: "var(--warn)" }}>{t("db.emptyAnon")}</span>
      ))}
      {db.editor && hasLocal && <button type="button" className="btn" id="db-save" disabled={db.saving} onClick={saveLocal}>{t("db.save")}</button>}
      <button type="button" className="btn" id="db-retry" onClick={refreshShared}>{t("db.refresh")}</button>
      {hasLocal && <button type="button" className="btn" id="db-drop" onClick={discardLocal}>{t("db.discard")}</button>}
    </>;
  }

  return (
    <div className="dbbar on" id="db-bar">
      {body}
      {db.note && <span style={{ color: db.note.bad ? "var(--bad)" : "var(--good)" }}>{t(db.note.key, db.note.vars)}</span>}
    </div>
  );
}
