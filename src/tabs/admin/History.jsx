// Admin: the price history of the last 30 days, newest first, with a way to remove a mistaken record.
// Removing happens straight away in the database (it is not part of the draft): click once to arm, again to remove.
import { useEffect, useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { GAYA_ROW } from "../../store/shared.js";
import { short, full } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import { useT, useName } from "../../i18n/index.jsx";

export default function AdminHistory() {
  const t = useT();
  const n = useName();
  const lang = useApp(s => s.lang);
  const history = useApp(s => s.history);
  const [filter, setFilter] = useState("");
  const [armed, setArmed] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const { loadHistory, removeHistory } = useApp.getState();
  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => { if (armed === null) return; const id = setTimeout(() => setArmed(null), 4000); return () => clearTimeout(id); }, [armed]);

  const when = new Intl.DateTimeFormat(lang === "pt" ? "pt-PT" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const rows = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return history.rows
      .map(r => ({ ...r, page: r.name === GAYA_ROW ? "Gaya" : r.name }))
      .filter(r => !f || r.page.toLowerCase().includes(f) || String(n(r.page)).toLowerCase().includes(f))
      .sort((a, b) => Date.parse(b.changed_at) - Date.parse(a.changed_at) || b.id - a.id);
  }, [history.rows, filter, n]);

  const remove = async id => {
    if (armed !== id) { setArmed(id); return; }
    setArmed(null); setBusy(true);
    const ok = await removeHistory(id);
    setBusy(false);
    setMsg(ok ? { key: "adm.hist.removed", bad: false } : { key: "adm.hist.removeFailed", bad: true });
  };

  if (history.status === "loading" || history.status === "idle") return <p className="mute">{t("history.loading")}</p>;
  if (history.status === "error") return <p className="mute">{t("adm.hist.missing")} <button type="button" className="btn" onClick={() => loadHistory(true)}>{t("history.retry")}</button></p>;
  return (
    <div className="adm-hist">
      <p className="mute">{t("adm.hist.help")}</p>
      <div className="adm-hist-bar">
        <input type="search" className="fld" placeholder={t("adm.hist.filter")} value={filter} onChange={e => setFilter(e.target.value)} />
        <button type="button" className="btn" onClick={() => loadHistory(true)}>{t("adm.hist.reload")}</button>
        {msg && <span style={{ color: msg.bad ? "var(--bad)" : "var(--good)" }}>{t(msg.key)}</span>}
      </div>
      {!rows.length ? <p className="mute">{t("history.none")}</p> : (
        <table className="adm-hist-table">
          <thead><tr><th>{t("adm.hist.when")}</th><th>{t("adm.hist.what")}</th><th>{t("adm.hist.change")}</th><th>{t("adm.hist.who")}</th><th /></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td className="mute">{when.format(Date.parse(r.changed_at))}</td>
                <td><span className="adm-hist-name"><Icon name={r.page} size={22} /> {n(r.page)}</span></td>
                <td title={(r.old_price === null ? "" : full(+r.old_price) + " → ") + full(+r.price) + " Yang"}>{r.old_price === null ? t("history.first") : short(+r.old_price)} → <b>{short(+r.price)}</b></td>
                <td className="mute">{r.changed_by_name || "—"}</td>
                <td><button type="button" className="btn adm-ghost" disabled={busy} onClick={() => remove(r.id)}>{armed === r.id ? t("adm.hist.removeSure") : t("adm.hist.remove")}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
