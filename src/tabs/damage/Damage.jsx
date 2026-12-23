import { useMemo } from "react";
import { useApp } from "../../store/useApp.js";
import { priceOf } from "../../lib/bills.js";
import { allSteps } from "../../lib/damage/steps.js";
import { rankSection, columnsFor } from "../../lib/damage/rank.js";
import HavePanel from "./HavePanel.jsx";
import SectionCard from "./SectionCard.jsx";
import { useT, useName } from "../../i18n/index.jsx";

// The Damage tab: what the player has, then per column the next permanent damage steps by Yang per 1%. Sorted by
// bonus % the columns are the four sections (monsters, Metin stones, bosses, dungeons); sorted by damage, the two
// targets (Metins, bosses). The maths is in lib/damage/; the wiki numbers in data.damage.
export default function Damage() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const { update } = useApp.getState();
  const by = settings.ext.sortBy || "bonus", cols = columnsFor(by);
  const data = useApp(s => s.data);
  const { extra, damage } = data;

  const ranked = useMemo(() => {
    const px = priceOf(settings), steps = allSteps(extra, damage, settings, { byName: data.byName, allm: data.allm, pity: data.pity });
    return Object.fromEntries(cols.map(sec => [sec, rankSection(steps, sec, px, settings.budget, { by, stats: settings.ext.stats, who: { level: settings.ext.level, cls: settings.ext.cls, group: settings.ext.group }, rules: damage.conversions })]));
  }, [settings, extra, data, by, cols]);
  const missing = [...new Set(cols.flatMap(sec => ranked[sec].missing))].sort();

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("dmg.title")}</h2>
      <p className="mute" style={{ maxWidth: "95ch" }}>{t("dmg.intro")}</p>
      <HavePanel />
      {/* bonus %: Yang per 1% of the section's bonus; damage: Yang per 1% more damage on the section's target */}
      <div className="dmg-sort" role="group" aria-label={t("dmg.sortBy")}>
        <span className="mute">{t("dmg.sortBy")}</span>
        {["bonus", "damage"].map(k => <button key={k} type="button" className="chip" aria-pressed={by === k} onClick={() => update(s => { s.ext.sortBy = k; })}>{t("dmg.sort." + k)}</button>)}
      </div>
      <div className={"dmg-sections" + (by === "damage" ? " dmg-two" : "")}>
        {cols.map(sec => <SectionCard key={sec} section={sec} r={ranked[sec]} by={by} />)}
      </div>
      {missing.length > 0 && <p className="mute dmg-foot">{t("dmg.missing", { list: missing.map(n).join(", ") })} <a className="linkbtn" href="#prices">{t("tab.prices")}</a></p>}
      <p className="mute dmg-foot">{t("dmg.random")}</p>
    </>
  );
}
