import { useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { useT } from "../../i18n/index.jsx";

// Save and restore: download or copy the settings, load them back, or reset everything.
export default function Backup() {
  const t = useT();
  const [msg, setMsg] = useState({ key: "", bad: false });
  const [pasted, setPasted] = useState("");
  const [armed, setArmed] = useState(0);        // when the reset button was first clicked
  const box = useRef(null);
  const say = (key, bad = false) => setMsg({ key, bad });   // key is an i18n key
  const current = () => useApp.getState().settings;

  const load = text => {
    let o;
    try { o = JSON.parse(text); } catch (e) { say("bk.msg.notFile", true); return false; }
    if (!useApp.getState().loadSettings(o)) { say("bk.msg.noSettings", true); return false; }
    say("bk.msg.loaded");
    return true;
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(current(), null, 1)], { type: "application/json" }));
    a.download = useApp.getState().data.site.name.toLowerCase() + "-calculator-settings-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    say("bk.msg.downloaded");
  };
  const copy = async () => {
    const t = JSON.stringify(current());
    try { await navigator.clipboard.writeText(t); say("bk.msg.copied"); }
    catch (e) { setPasted(t); setTimeout(() => box.current && box.current.select()); say("bk.msg.copyBlocked", true); }
  };
  const loadFile = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => load(String(r.result));
    r.readAsText(f);
    e.target.value = "";
  };
  const loadPasted = () => {
    if (!pasted.trim()) { say("bk.msg.pasteFirst", true); return; }
    if (load(pasted.trim())) setPasted("");
  };
  const reset = () => {
    if (Date.now() - armed > 5000) { setArmed(Date.now()); return; }   // first click only arms it
    setArmed(0);
    useApp.getState().resetSettings();
    say("bk.msg.resetDone");
  };

  return (
    <>
      <p className="mute" style={{ margin: "0 0 10px", maxWidth: "85ch" }}>{t("bk.help")}</p>
      <div className="bk">
        <button type="button" className="btn" id="bk-download" onClick={download}>{t("bk.download")}</button>
        <button type="button" className="btn" id="bk-copy" onClick={copy}>{t("bk.copy")}</button>
        <label htmlFor="bk-file" className="mute">{t("bk.loadFile")} <input type="file" id="bk-file" accept=".json,application/json,text/plain" onChange={loadFile} /></label>
      </div>
      <label htmlFor="bk-text" className="mute" style={{ display: "block", marginTop: 12 }}>{t("bk.pasteLabel")}</label>
      <textarea id="bk-text" ref={box} spellCheck={false} value={pasted} onChange={e => setPasted(e.target.value)} />
      <div className="bk" style={{ marginTop: 8 }}>
        <button type="button" className="btn" id="bk-load" onClick={loadPasted}>{t("bk.loadPasted")}</button>
        <button type="button" className="btn" id="bk-reset" onClick={reset}>{armed ? t("bk.resetConfirm") : t("bk.reset")}</button>
        <span id="bk-msg" role="status" style={{ color: msg.bad ? "var(--bad)" : "var(--good)" }}>{msg.key ? t(msg.key) : ""}</span>
      </div>
    </>
  );
}
