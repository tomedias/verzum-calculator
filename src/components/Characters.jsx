import { useEffect, useRef, useState } from "react";
import { useApp } from "../store/useApp.js";
import { MAX_CHARS, CHAR_NAME } from "../store/settings.js";
import { useT } from "../i18n/index.jsx";
import CommitInput from "./CommitInput.jsx";

// What a character is called on the page: its name, or "Character 2" for one without.
export const charLabel = (t, name, index) => name || t("char.unnamed", { n: index + 1 });

// The characters at the top right: a button with the one in use, which opens the list to switch, add, copy, rename
// and delete. Each character keeps its own "what you have"; prices and rules are the same for all (store/settings.js).
export default function Characters() {
  const t = useT();
  const chars = useApp(s => s.settings.chars);
  const cur = useApp(s => s.settings.cur);
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);   // "Delete this one?" is showing
  const [added, setAdded] = useState(false);     // a character was just added: its name box takes the typing
  const box = useRef(null);
  const A = useApp.getState();

  // close the list on a click outside it or on Escape
  useEffect(() => {
    if (!open) return;
    const click = e => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  useEffect(() => { setAsking(false); }, [open, cur]);
  useEffect(() => {
    if (!added) return;
    setAdded(false);
    const name = document.getElementById("char-name");
    if (name) { name.focus(); name.select(); }
  }, [added]);

  const label = i => charLabel(t, chars[i].name, i);
  const full = chars.length >= MAX_CHARS;
  const add = opts => { A.addChar(opts); setAdded(true); };
  return (
    <div className="acct chars" ref={box}>
      <button type="button" className="chip" id="char-open" aria-expanded={open} title={t("char.help")} onClick={() => setOpen(!open)}>
        {chars[cur].name && <><span className="char-word">{t("char.label")}</span>{" "}</>}<span className="char-now">{label(cur)}</span>{" "}<span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="acct-pop char-pop" role="group" aria-label={t("char.title")}>
          <ul className="char-list">
            {chars.map((c, i) => (
              <li key={i}>
                <button type="button" className="char-pick" aria-pressed={i === cur} onClick={() => { A.switchChar(i); setOpen(false); }}>{label(i)}</button>
              </li>
            ))}
          </ul>
          <label htmlFor="char-name">{t("char.name")}</label>
          <CommitInput key={cur} id="char-name" type="text" maxLength={CHAR_NAME} autoComplete="off" placeholder={t("char.unnamed", { n: cur + 1 })}
            value={chars[cur].name} onCommit={v => A.renameChar(cur, v)} />
          {asking ? (
            <>
              <span className="acct-note" id="char-ask" style={{ color: "var(--bad)" }}>{t("char.deleteAsk", { name: label(cur) })}</span>
              <div className="char-acts">
                <button type="button" className="btn" id="char-delete-yes" onClick={() => A.removeChar(cur)}>{t("char.deleteYes")}</button>
                <button type="button" className="btn" id="char-delete-no" onClick={() => setAsking(false)}>{t("char.cancel")}</button>
              </div>
            </>
          ) : (
            <div className="char-acts">
              <button type="button" className="btn" id="char-new" disabled={full} onClick={() => add({})}>{t("char.new")}</button>
              <button type="button" className="btn" id="char-copy" disabled={full} onClick={() => add({ copy: true, name: t("char.copyOf", { name: label(cur) }) })}>{t("char.copy")}</button>
              <button type="button" className="btn" id="char-delete" disabled={chars.length < 2} onClick={() => setAsking(true)}>{t("char.delete")}</button>
            </div>
          )}
          {full && <span className="acct-note">{t("char.full", { n: MAX_CHARS })}</span>}
          <span className="acct-note char-help">{t("char.help")}</span>
        </div>
      )}
    </div>
  );
}
