import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import { oneIn } from "../../lib/unlucky.js";
import Icon from "../../components/Icon.jsx";
import { wordClass } from "./FailsTable.jsx";
import { dateText } from "./LuckVerdict.jsx";
import { useT, useName } from "../../i18n/index.jsx";

// The tries saved in this browser, newest first, with Open, Rename and Delete.
// saves: the list; onStore(list) saves a changed list and returns false when the browser refuses.
export default function SavedTries({ saves, onStore, onOpen }) {
  const t = useT();
  const n = useName();
  const lang = useApp(s => s.lang);
  const byName = useApp(s => s.data.byName);
  const [renaming, setRenaming] = useState(null);   // { id, name } while a name is being changed

  const rename = e => {
    e.preventDefault();
    const name = renaming.name.trim();
    if (name) onStore(saves.map(s => (s.id === renaming.id ? { ...s, name: name.slice(0, 120) } : s)));
    setRenaming(null);
  };
  const remove = sv => { if (window.confirm(t("luck.deleteAsk"))) onStore(saves.filter(s => s.id !== sv.id)); };

  return (
    <section className="card" aria-label={t("luck.savedTitle")}>
      <h2>{t("luck.savedTitle")}</h2>
      <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0 }}>{t("luck.savedOnly")}</p>
      {!saves.length ? <p className="pad mute" style={{ paddingTop: 0 }}>{t("luck.savedNone")}</p> : (
        <ul className="luck-saves">
          {saves.map(sv => {
            const there = !!byName[sv.item], r = sv.result || {}, w = r.word;
            const k = w && w !== "normal" ? oneIn(Math.min(r.U ?? 1, r.L ?? 1)) : null;
            return (
              <li key={sv.id}>
                <Icon name={sv.item} size={32} />
                <div className="who">
                  {renaming && renaming.id === sv.id ? (
                    <form onSubmit={rename} className="luck-save">
                      <input type="text" value={renaming.name} maxLength={120} autoFocus aria-label={t("luck.saveName")} onChange={e => setRenaming({ ...renaming, name: e.target.value })} />
                      <button type="submit" className="btn">{t("luck.saveGo")}</button>
                      <button type="button" className="linkbtn" onClick={() => setRenaming(null)}>{t("luck.cancel")}</button>
                    </form>
                  ) : <b>{sv.name}</b>}
                  <span className="sub">
                    {dateText(sv.savedAt, lang)} · {n(sv.item)}
                    {w && <> · <span className={wordClass(w)}>{t("luck.word." + w)}</span>{k !== null && <> · {t("luck.oneIn", { n: k.toLocaleString("en-US") })}</>}</>}
                  </span>
                  {!there && <span className="sub n2">{t("luck.itemGone")}</span>}
                </div>
                <div className="acts">
                  {there && <button type="button" className="btn" onClick={() => onOpen(sv)}>{t("luck.open")}</button>}
                  <button type="button" className="linkbtn" onClick={() => setRenaming({ id: sv.id, name: sv.name })}>{t("luck.rename")}</button>
                  <button type="button" className="linkbtn" onClick={() => remove(sv)}>{t("luck.delete")}</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
