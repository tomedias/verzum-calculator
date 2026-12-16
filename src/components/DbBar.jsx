import { useState } from "react";
import { useApp } from "../store/useApp.js";

// The strip under the header: where the data comes from, editor sign-in, refresh.
export default function DbBar() {
  const db = useApp(s => s.db);
  const hasLocal = useApp(s => Object.keys(s.settings.over).length > 0 || s.settings.localCfg);
  const { signIn, signOut, refreshShared, discardLocal, seedShared } = useApp.getState();
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!db.on) return null;

  const submit = async () => {
    if (await signIn(email.trim(), password)) { setFormOpen(false); setPassword(""); }
  };

  let body;
  if (db.status === "loading") {
    body = <><span className="dot" /><span>Loading shared data…</span></>;
  } else if (db.status === "error") {
    body = <>
      <span className="dot bad" />
      <span>The shared database could not be reached, so the built-in values are shown.</span>
      <button type="button" className="btn" id="db-retry" onClick={refreshShared}>Try again</button>
    </>;
  } else {
    body = <>
      <span className="dot ok" />
      {db.session ? <>
        <span>
          Signed in as <b>{db.session.email}</b>
          {db.editor ? ". Price, rule and recipe changes are saved for everyone." : ", which is not on the editors list. Your changes stay in this browser."}
        </span>
        <button type="button" className="btn" id="db-out" onClick={signOut}>Sign out</button>
      </> : <>
        <span>Prices, rules and item data come from the shared database. Your changes stay in this browser.</span>
        {formOpen ? <>
          <label htmlFor="db-email" className="mute">Email <input id="db-email" type="email" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} /></label>
          <label htmlFor="db-pass" className="mute">Password <input id="db-pass" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={e => { if (e.key === "Enter") submit(); }} /></label>
          <button type="button" className="btn" id="db-in" onClick={submit}>Sign in</button>
        </> : (
          <button type="button" className="btn" id="db-open" onClick={() => { setFormOpen(true); useApp.setState(s => ({ db: { ...s.db, note: "" } })); }}>Editor sign-in</button>
        )}
      </>}
      {db.empty && (db.editor ? <>
        <span style={{ color: "var(--warn)" }}>The database is still empty.</span>
        <button type="button" className="btn" id="db-seed" onClick={seedShared}>Fill it with this page's data</button>
      </> : (
        <span style={{ color: "var(--warn)" }}>The database is still empty, so the built-in values are shown. An editor has to sign in and fill it.</span>
      ))}
      <button type="button" className="btn" id="db-retry" onClick={refreshShared}>Refresh</button>
      {hasLocal && <button type="button" className="btn" id="db-drop" onClick={discardLocal}>Discard my local changes</button>}
    </>;
  }

  return (
    <div className="dbbar on" id="db-bar">
      {body}
      {db.note && <span style={{ color: db.noteBad ? "var(--bad)" : "var(--good)" }}>{db.note}</span>}
    </div>
  );
}
