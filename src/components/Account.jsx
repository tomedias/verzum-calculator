import { useEffect, useRef, useState } from "react";
import { useApp } from "../store/useApp.js";
import { useT } from "../i18n/index.jsx";

// Editor sign-in at the top right: a button that opens a small form, or the signed-in email and Sign out.
export default function Account() {
  const t = useT();
  const db = useApp(s => s.db);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const box = useRef(null);

  // close the form on a click outside it or on Escape
  useEffect(() => {
    if (!open) return;
    const click = e => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);

  if (!db.on) return null;
  const note = db.note && db.note.where === "acct" ? db.note : null;

  if (db.session) {
    return (
      <div className="acct" ref={box}>
        <span className="who" title={t(db.editor ? "acct.editorTitle" : "acct.otherTitle")}>
          {db.session.email}{!db.editor && db.status === "ok" && <span className="mute"> {t("acct.notEditor")}</span>}
        </span>
        <button type="button" className="chip" id="db-out" onClick={() => useApp.getState().signOut()}>{t("db.signOut")}</button>
      </div>
    );
  }

  const submit = async e => {
    e.preventDefault();
    if (await useApp.getState().signIn(email.trim(), password)) { setPassword(""); setOpen(false); }
  };
  return (
    <div className="acct" ref={box}>
      <button type="button" className="chip" id="db-open" aria-expanded={open}
        onClick={() => { setOpen(!open); useApp.setState(s => ({ db: { ...s.db, note: null } })); }}>{t("db.openSignIn")}</button>
      {open && (
        <form className="acct-pop" onSubmit={submit}>
          <label htmlFor="db-email">{t("db.email")}</label>
          <input id="db-email" type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} />
          <label htmlFor="db-pass">{t("db.password")}</label>
          <input id="db-pass" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          <button type="submit" className="btn" id="db-in">{t("db.signIn")}</button>
          {note && <span className="acct-note" style={{ color: note.bad ? "var(--bad)" : "var(--good)" }}>{t(note.key, note.vars)}</span>}
        </form>
      )}
    </div>
  );
}
