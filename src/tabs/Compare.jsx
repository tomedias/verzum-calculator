import { useMemo, useState } from "react";
import { useApp } from "../store/useApp.js";
import Icon from "../components/Icon.jsx";
import CopyCode from "../components/CopyCode.jsx";
import { profileOf, fromCode, compareProfiles, tally, MAX_OTHERS, NAME_LENGTH } from "../lib/compare.js";
import { otherChars } from "../store/settings.js";
import { charLabel } from "../components/Characters.jsx";
import { CLASSES, alchemyItem, tileName } from "../lib/damage/steps.js";
import { PASSIVE_LEVELS } from "../lib/bills.js";
import { useT, useName } from "../i18n/index.jsx";

// The Compare tab: what you have (the Damage tab's "What you have" card) next to what another player has. The other
// player's side comes from a code they copied on their Damage tab; pasted codes are kept in this browser
// (settings.others). The user's other characters (settings.chars) are listed first, read as they are, with no code.
// A code made before weapons and talismans were in it does not say them: those rows are left out, with a note.
// The reading and the comparison are in lib/compare.js.
export default function Compare() {
  const t = useT();
  const ext = useApp(s => s.settings.ext);
  const others = useApp(s => s.settings.others) || [];
  const chars = useApp(s => s.settings.chars), cur = useApp(s => s.settings.cur);
  const data = useApp(s => s.data);
  const { update } = useApp.getState();
  const [text, setText] = useState(""), [name, setName] = useState("");
  const [note, setNote] = useState(null);       // { key, vars, bad } under the paste box
  const [picked, setPicked] = useState(0);      // which saved player is shown
  const [onlyDiff, setOnlyDiff] = useState(false);

  // who can be compared with: the user's other characters, then the pasted players (i: the position in `others`)
  const own = useMemo(() => otherChars({ chars, cur }), [chars, cur]);
  const players = [...own.map(c => ({ name: charLabel(t, c.name, c.index), ext: c.ext })), ...others.map((o, i) => ({ name: o.name, code: o.code, i }))];
  const at = Math.min(picked, players.length - 1), other = players[at];
  const mine = useMemo(() => profileOf(ext, data), [ext, data]);
  const otherExt = other && other.ext, otherCode = other && other.code;
  const theirs = useMemo(() => (otherExt ? { profile: profileOf(otherExt, data), dropped: 0 } : otherCode ? fromCode(otherCode, data) : null), [otherExt, otherCode, data]);
  const groups = useMemo(() => (theirs && theirs.profile ? compareProfiles(mine, theirs.profile, data, theirs.old) : null), [mine, theirs, data]);
  const count = groups && tally(groups);

  const add = ev => {
    ev.preventDefault();
    if (others.length >= MAX_OTHERS) return setNote({ key: "cmp.full", vars: { n: MAX_OTHERS }, bad: true });
    const r = fromCode(text, data);
    if (r.error) return setNote({ key: "cmp.err." + r.error, bad: true });
    const called = name.trim().slice(0, NAME_LENGTH) || t("cmp.player", { n: others.length + 1 });
    update(s => { s.others = [...(s.others || []), { name: called, code: r.code }]; });
    setPicked(players.length);
    setText(""); setName("");
    setNote(r.dropped ? { key: "cmp.dropped", vars: { n: r.dropped }, bad: true } : { key: "cmp.added", vars: { name: called } });
  };
  const remove = i => {
    update(s => { s.others.splice(i, 1); });
    setPicked(p => (own.length + i < p ? p - 1 : p));
    setNote(null);
  };

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("cmp.title")}</h2>
      <p className="mute" style={{ maxWidth: "95ch" }}>{t("cmp.intro")}</p>
      <section className="card cmp-card" aria-label={t("cmp.addTitle")}>
        <h2>{t("cmp.addTitle")}</h2>
        <form className="pad cmp-add" onSubmit={add}>
          <label className="cmp-field cmp-field-code"><span>{t("cmp.paste")}</span>
            <textarea id="cmp-paste" rows="2" spellCheck="false" autoComplete="off" placeholder={t("cmp.pastePh")} value={text} onChange={ev => setText(ev.target.value)} />
          </label>
          <label className="cmp-field"><span>{t("cmp.name")}</span>
            <input id="cmp-name" type="text" maxLength={NAME_LENGTH} autoComplete="off" placeholder={t("cmp.namePh")} value={name} onChange={ev => setName(ev.target.value)} />
          </label>
          <button type="submit" className="btn" id="cmp-add">{t("cmp.add")}</button>
          <p className={"cmp-note" + (note && note.bad ? " bad" : "")} id="cmp-note" role="status">{note ? t(note.key, note.vars) : ""}</p>
        </form>
        <div className="pad cmp-share">
          <h3>{t("cmp.yourCode")}</h3>
          <CopyCode />
        </div>
      </section>

      <section className="card cmp-card" aria-label={t("cmp.players")}>
        <div className="toolhead">
          <h2>{t("cmp.players")}</h2>
          {groups && <label><input type="checkbox" id="cmp-only-diff" checked={onlyDiff} onChange={ev => setOnlyDiff(ev.target.checked)} /> {t("cmp.onlyDiff")}</label>}
        </div>
        <div className="pad">
          {players.length === 0 ? <p className="mute" id="cmp-none">{t("cmp.none")}</p> : (
            <ul className="cmp-players">
              {players.map((o, k) => (
                <li key={k} className={o.ext ? "cmp-own" : undefined}>
                  <button type="button" className="chip" aria-pressed={k === at} onClick={() => setPicked(k)}>{o.name}{o.ext && <> <span className="cmp-own-tag">{t("cmp.yours")}</span></>}</button>
                  {!o.ext && <button type="button" className="cmp-x" aria-label={t("cmp.remove", { name: o.name })} title={t("cmp.remove", { name: o.name })} onClick={() => remove(o.i)}>×</button>}
                </li>
              ))}
            </ul>
          )}
          {other && !groups && <p className="cmp-note bad" id="cmp-unreadable">{t("cmp.unreadable", { name: other.name })}</p>}
          {groups && (
            <>
              <p className="cmp-summary" id="cmp-summary">
                {count.a + count.b + count.other === 0 ? t("cmp.allSame") : t("cmp.summary", { a: count.a, b: count.b, same: count.same, name: other.name }) + (count.other ? " " + t("cmp.summaryOther", { n: count.other }) : "")}
              </p>
              {theirs.dropped > 0 && <p className="cmp-note bad">{t("cmp.dropped", { n: theirs.dropped })}</p>}
              {theirs.old && <p className="cmp-note" id="cmp-old">{t("cmp.old", { name: other.name })}</p>}
              <Table groups={groups} name={other.name} onlyDiff={onlyDiff} />
            </>
          )}
        </div>
      </section>
    </>
  );
}

// You in one column, the other player in the next; the side that is ahead in a row is marked. A permanent item (the
// rows with an icon) is named as on its Damage tab tile, without the note in brackets.
function Table({ groups, name, onlyDiff }) {
  const t = useT();
  const n = useName();
  const shown = groups.map(g => ({ ...g, rows: g.rows.filter(r => !onlyDiff || !r.same) })).filter(g => g.rows.length);
  if (!shown.length) return null;
  return (
    <div className="cmp-scroll">
      <table className="cmp-table" id="cmp-table">
        <thead>
          <tr><th scope="col">{t("cmp.what")}</th><th scope="col">{t("cmp.you")}</th><th scope="col">{name}</th></tr>
        </thead>
        {shown.map(g => (
          <tbody key={g.id} id={"cmp-group-" + g.id}>
            <tr className="cmp-group"><th colSpan="3" scope="rowgroup">{t("cmp.group." + g.id)}</th></tr>
            {g.rows.map(r => (
              <tr key={r.id} id={"cmp-row-" + r.id.replace(/\W+/g, "-")} className={r.same ? "cmp-same" : "cmp-diff"}>
                <th scope="row">
                  <span className="cmp-label">{r.icon && <Icon name={r.icon.name} size={24} vnum={r.icon.vnum} />}{r.label.key ? t(r.label.key) : r.icon ? tileName(n(r.label.name)) : n(r.label.name)}</span>
                </th>
                {["a", "b"].map(side => (
                  <td key={side} className={r.ahead === side ? "cmp-ahead" : undefined}>
                    <span className="cmp-value"><Value kind={r.kind} v={r[side]} />{r.ahead === side && <span className="cmp-mark" role="img" aria-label={t("cmp.ahead")} title={t("cmp.ahead")}>▲</span>}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

// One player's side of a row, written the way the Damage tab writes it.
function Value({ kind, v }) {
  const t = useT();
  const n = useName();
  const biology = useApp(s => s.data.extra.biology);
  const none = <span className="mute">—</span>;
  switch (kind) {
    case "pct": return v + "%";
    case "avg": return v == null ? none : v + "%";
    case "plus": return v < 0 ? none : "+" + v;
    case "cls": return v < 0 ? none : t("dmg.cls." + CLASSES[v]);
    case "group": return v[0] < 0 ? none : t(`dmg.group.${v[0]}.${v[1]}`);
    case "rank": return t("dmg.rank" + v);
    case "equip": return v.item ? <><Icon name={v.item} size={28} level={v.lv} /><span>{n(v.item)} +{v.lv}</span></> : none;
    case "stone": return v[1] ? <><Icon name={alchemyItem(v[0], v[1])} size={28} tip={false} /><span>{t("dmg.grade" + v[1])}</span></> : none;
    case "skill": return v ? String(v) : t("pet.locked");
    case "flag": return <span className={v ? "cmp-yes" : "cmp-no"} role="img" aria-label={t(v ? "cmp.yes" : "cmp.no")}>{v ? "✓" : "✗"}</span>;
    case "count": return t("cmp.count", { have: v[0], of: v[1] });
    case "bio": return v >= biology.length ? t("dmg.bioDone") : t("dmg.step.bio", { lv: biology[v].level });
    case "passive": return PASSIVE_LEVELS[v];
    default: return String(v);
  }
}
