import { useMemo, useState } from "react";
import { useApp } from "../store/useApp.js";
import { profileOf, toCode } from "../lib/compare.js";
import { useT } from "../i18n/index.jsx";

// Puts text on the clipboard: the browser's own way, or, where a page may not use it, the older way of copying a
// selected box. Says whether it worked.
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  try {
    const box = document.createElement("textarea");
    box.value = text;
    box.readOnly = true;
    box.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.appendChild(box);
    box.select();
    const done = document.execCommand("copy");
    box.remove();
    return done;
  } catch (e) { return false; }
}

// "Copy my code": puts the player's code (lib/compare.js) on the clipboard, and shows it so it can be copied by hand
// where the browser will not do it. The code always is the one of what the player has right now.
export default function CopyCode() {
  const t = useT();
  const ext = useApp(s => s.settings.ext);
  const data = useApp(s => s.data);
  const code = useMemo(() => toCode(profileOf(ext, data), data), [ext, data]);
  // the code last asked for, and whether the browser copied it; a change to what the player has ends the "Copied."
  const [asked, setAsked] = useState(null);
  const copy = async () => setAsked({ code, copied: await copyText(code) });
  return (
    <div className="cmp-copy">
      <button type="button" className="btn" id="cmp-copy" onClick={copy}>{t("cmp.copy")}</button>
      {asked && (
        <>
          <input className="cmp-code" id="cmp-own-code" readOnly value={code} aria-label={t("cmp.yourCode")} onFocus={e => e.target.select()} />
          <span className={"cmp-note" + (asked.copied ? "" : " bad")} role="status">{asked.code !== code ? "" : t(asked.copied ? "cmp.copied" : "cmp.copyByHand")}</span>
        </>
      )}
    </div>
  );
}
