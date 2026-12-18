import { useMemo } from "react";
import { useApp } from "../../store/useApp.js";
import { priceOf } from "../../lib/bills.js";
import { SECTIONS, allSteps } from "../../lib/damage/steps.js";
import { rankSection } from "../../lib/damage/rank.js";
import { damage } from "../../data/damage.js";
import HavePanel from "./HavePanel.jsx";
import EquipPanel from "./EquipPanel.jsx";
import SectionCard from "./SectionCard.jsx";
import { useT, useName } from "../../i18n/index.jsx";

// The Damage tab: what the player has, then per section (monsters, Metin stones, bosses, dungeons) the next
// permanent damage steps by Yang per 1%. The maths is in lib/damage/; the wiki numbers in data/damage.js.
export default function Damage() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const data = useApp(s => s.data);
  const extra = data.extra;

  const ranked = useMemo(() => {
    const px = priceOf(settings), steps = allSteps(extra, damage, settings, { byName: data.byName, allm: data.allm, pity: data.pity });
    return Object.fromEntries(SECTIONS.map(sec => [sec, rankSection(steps, sec, px)]));
  }, [settings, extra, data]);
  const missing = [...new Set(SECTIONS.flatMap(sec => ranked[sec].missing))].sort();

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("dmg.title")}</h2>
      <p className="mute" style={{ maxWidth: "95ch" }}>{t("dmg.intro")}</p>
      <EquipPanel />
      <HavePanel damage={damage} />
      <div className="dmg-sections">
        {SECTIONS.map(sec => <SectionCard key={sec} section={sec} r={ranked[sec]} />)}
      </div>
      {missing.length > 0 && <p className="mute dmg-foot">{t("dmg.missing", { list: missing.map(n).join(", ") })} <a className="linkbtn" href="#prices">{t("tab.prices")}</a></p>}
      <p className="mute dmg-foot">{t("dmg.random")}</p>
    </>
  );
}
