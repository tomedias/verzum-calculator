import { useRef, useState } from "react";
import { useApp } from "../../store/useApp.js";

// Save and restore: download or copy the settings, load them back, or reset everything.
export default function Backup() {
  const [msg, setMsg] = useState({ text: "", bad: false });
  const [pasted, setPasted] = useState("");
  const [armed, setArmed] = useState(0);        // when the reset button was first clicked
  const box = useRef(null);
  const say = (text, bad = false) => setMsg({ text, bad });
  const current = () => useApp.getState().settings;

  const load = text => {
    let o;
    try { o = JSON.parse(text); } catch (e) { say("That is not a settings file: it could not be read. Copy or download the settings again and retry.", true); return false; }
    if (!useApp.getState().loadSettings(o)) { say("That file has no calculator settings in it.", true); return false; }
    say("Settings loaded.");
    return true;
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(current(), null, 1)], { type: "application/json" }));
    a.download = "verzum-calculator-settings-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    say("Settings file downloaded.");
  };
  const copy = async () => {
    const t = JSON.stringify(current());
    try { await navigator.clipboard.writeText(t); say("Settings copied. Paste them somewhere safe."); }
    catch (e) { setPasted(t); setTimeout(() => box.current && box.current.select()); say("Copying was blocked, so the settings are in the box below: select and copy them from there.", true); }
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
    if (!pasted.trim()) { say("Paste your copied settings into the box first.", true); return; }
    if (load(pasted.trim())) setPasted("");
  };
  const reset = () => {
    if (Date.now() - armed > 5000) { setArmed(Date.now()); return; }   // first click only arms it
    setArmed(0);
    useApp.getState().resetSettings();
    say("Everything is back to the starting values.");
  };

  return (
    <>
      <p className="mute" style={{ margin: "0 0 10px", maxWidth: "85ch" }}>Everything you change is kept in this browser. To back it up or move it to another browser or computer, save your settings as a file or copy them as text, then load them there. This covers prices, rules, recipes, scroll picks, guarantee numbers and your pet and passive selections.</p>
      <div className="bk">
        <button type="button" className="btn" id="bk-download" onClick={download}>Download settings file</button>
        <button type="button" className="btn" id="bk-copy" onClick={copy}>Copy settings as text</button>
        <label htmlFor="bk-file" className="mute">Load a settings file <input type="file" id="bk-file" accept=".json,application/json,text/plain" onChange={loadFile} /></label>
      </div>
      <label htmlFor="bk-text" className="mute" style={{ display: "block", marginTop: 12 }}>Or paste copied settings here</label>
      <textarea id="bk-text" ref={box} spellCheck={false} value={pasted} onChange={e => setPasted(e.target.value)} />
      <div className="bk" style={{ marginTop: 8 }}>
        <button type="button" className="btn" id="bk-load" onClick={loadPasted}>Load pasted settings</button>
        <button type="button" className="btn" id="bk-reset" onClick={reset}>{armed ? "Click again to confirm the reset" : "Reset everything to the starting values"}</button>
        <span id="bk-msg" role="status" style={{ color: msg.bad ? "var(--bad)" : "var(--good)" }}>{msg.text}</span>
      </div>
    </>
  );
}
