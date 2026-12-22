import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import Icon from "../../components/Icon.jsx";
import { STONES, alchemyItem, stoneTopLevel, bonusSections, gainLabel } from "../../lib/damage/steps.js";
import { useT, useName } from "../../i18n/index.jsx";
import circleArt from "../../assets/alchemy-circle.png";

// The game's alchemy page (a screenshot; its purple slot is not used). Each stone's square on it: the frame's measured
// outer edges, in pixels of the 396 × 375 picture.
const ART = { w: 396, h: 375 };
const PLACE = {
  diamond: [128, 54, 46, 47], onyx: [298, 139, 49, 46], garnet: [275, 246, 48, 47],
  sapphire: [178, 293, 47, 47], jade: [80, 247, 48, 46], ruby: [56, 139, 48, 46],
};
const placeStyle = ([x, y, w, h]) => ({
  left: (x / ART.w) * 100 + "%", top: (y / ART.h) * 100 + "%", width: (w / ART.w) * 100 + "%", height: (h / ART.h) * 100 + "%",
});

// "Alchemy": click a stone, then pick its class and clarity. Each counts at the top level of that grade with all its
// bonuses; better stones are bought at the market prices on the Prices tab (see alchemySteps in lib/damage/steps.js).
export default function AlchemyPanel() {
  const t = useT();
  const n = useName();
  const A = useApp(s => s.settings.ext.alchemy);
  const damage = useApp(s => s.data.damage);
  const { update } = useApp.getState();
  const [open, setOpen] = useState("jade");
  const grades = [0, 1, 2, 3, 4, 5, 6];
  // the stone's own tooltip: the wiki only has +0 stones, so its name at the top level and the damage bonus it gives
  const tip = (key, g) => {
    const b = (damage.alchemy && damage.alchemy[key]) || {};
    const lines = bonusSections(b).map(sec => "+" + b[sec][g - 1] + gainLabel(sec).unit + " " + t(gainLabel(sec).key, undefined, sec));
    return [n(alchemyItem(key, g)) + " +" + stoneTopLevel(g)].concat(lines).join("\n");
  };

  return (
    <div className="dmg-alch">
      <div className="dmg-circle" role="group" aria-label={t("dmg.alchemy")} style={{ backgroundImage: `url(${circleArt})` }}>
        {STONES.map(({ key }) => {
          const g = A[key];
          return (
            <button type="button" key={key} id={"dmg-stone-" + key} className={"dmg-slot dmg-stone" + (key === open ? " on" : "") + (g ? " filled" : "")} style={placeStyle(PLACE[key])}
              aria-pressed={key === open} aria-label={t("dmg.stone." + key) + ": " + t("dmg.grade" + g)} title={g > 0 ? tip(key, g) : t("dmg.stone." + key)} onClick={() => setOpen(key)}>
              {g > 0 && <Icon name={alchemyItem(key, g)} size={44} tip={false} />}
            </button>
          );
        })}
      </div>
      <label className="dmg-field"><span>{t("dmg.stone." + open)}</span>
        <select className="sel" id="dmg-stone-grade" value={A[open]} onChange={ev => update(s => { s.ext.alchemy[open] = +ev.target.value; })}>
          {grades.map(g => <option key={g} value={g}>{t("dmg.grade" + g)}</option>)}
        </select>
      </label>
      <p className="sub dmg-extra">{t("dmg.alchemyHelp")} {A[open] > 0 && n(alchemyItem(open, A[open])) + " +" + stoneTopLevel(A[open])}</p>
    </div>
  );
}
