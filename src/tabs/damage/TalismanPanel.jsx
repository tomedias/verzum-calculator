import { useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import { TALISMANS, talismanData, talismanSet, bonusSections, gainLabel } from "../../lib/damage/steps.js";
import { useT, useName } from "../../i18n/index.jsx";
import panelArt from "../../assets/talisman-panel.png";

// The game's talisman panel (a screenshot with its slots empty; the soul in the middle is not used). Each element's
// slot on it: the frame's measured edges, in pixels of the 283 × 328 picture.
const ART = { w: 283, h: 328 };
const PLACE = {
  fire: [111, 12, 59, 58], ice: [211, 73, 59, 58], lightning: [211, 198, 59, 58],
  wind: [111, 260, 59, 58], dark: [10, 198, 59, 58], earth: [10, 73, 59, 58],
};
const placeStyle = ([x, y, w, h]) => ({
  left: (x / ART.w) * 100 + "%", top: (y / ART.h) * 100 + "%", width: (w / ART.w) * 100 + "%", height: (h / ART.h) * 100 + "%",
});

// What the data says about the talismans (talismanData), or null when it has none.
export function useTalismans() {
  const damage = useApp(s => s.data.damage), byName = useApp(s => s.data.byName);
  return useMemo(() => talismanData(damage, byName), [damage, byName]);
}

// The panel with the talismans the player has in their slots. With onPick the slots are buttons (the dialog);
// without it they are only a picture (the small one next to the equipment, which is one button as a whole).
export function TalismanSlots({ open, onPick, icon = 44 }) {
  const n = useName();
  const levels = useApp(s => s.settings.ext.talismans) || {};
  const tal = useTalismans();
  if (!tal) return null;
  return (
    <span className="dmg-tal" style={{ backgroundImage: `url(${panelArt})` }}>
      {TALISMANS.map(k => {
        const lv = Number.isInteger(levels[k]) ? levels[k] : -1, name = tal.items[k];
        const inside = lv >= 0 && <><Icon name={name} size={icon} level={lv} tip={!onPick} /><span className="dmg-slot-lv">+{lv}</span></>;
        const cls = "dmg-slot dmg-talisman" + (k === open ? " on" : "") + (lv >= 0 ? " filled" : "");
        return onPick
          ? <button type="button" key={k} id={"dmg-talisman-" + k} className={cls} style={placeStyle(PLACE[k])} aria-pressed={k === open} aria-label={n(name) + ": " + (lv >= 0 ? "+" + lv : "—")} title={n(name)} onClick={() => onPick(k)}>{inside}</button>
          : <span key={k} className={cls} style={placeStyle(PLACE[k])}>{inside}</span>;
      })}
    </span>
  );
}

// "Talismans" (in a dialog, like the alchemy): click a talisman, then pick its level. Below, the set bonuses from
// the data, the ones the player has reached marked.
export default function TalismanPanel() {
  const t = useT();
  const n = useName();
  const levels = useApp(s => s.settings.ext.talismans) || {};
  const tal = useTalismans();
  const { update } = useApp.getState();
  const [open, setOpen] = useState("fire");
  if (!tal) return null;
  const lv = Number.isInteger(levels[open]) ? levels[open] : -1, set = talismanSet(tal, levels);
  const bonus = gain => bonusSections(gain).map(sec => "+" + gain[sec] + gainLabel(sec).unit + " " + t(gainLabel(sec).key, undefined, sec)).join(", ");

  return (
    <div className="dmg-alch">
      <TalismanSlots open={open} onPick={setOpen} icon={52} />
      <label className="dmg-field"><span>{n(tal.items[open])}</span>
        <select className="sel" id="dmg-talisman-level" value={lv} onChange={ev => update(s => { s.ext.talismans = { ...s.ext.talismans, [open]: +ev.target.value }; })}>
          <option value={-1}>{t("dmg.none")}</option>
          {Array.from({ length: tal.top[open] + 1 }, (_, l) => <option key={l} value={l}>+{l}</option>)}
        </select>
      </label>
      <p className="sub dmg-extra">{t("dmg.talismanHelp")}</p>
      <ul className="dmg-tal-sets">
        {tal.sets.filter(s => Object.keys(s.gain).length).map(s => (
          <li key={s.level} className={set.level >= s.level ? "on" : undefined}><b>+{s.level}</b> <span>{bonus(s.gain)}</span></li>
        ))}
      </ul>
      <p className="sub dmg-extra" id="dmg-talisman-set">{set.level >= 0 ? t("dmg.talismanSetNow", { lv: set.level }) : t("dmg.talismanNoSet")}</p>
    </div>
  );
}
