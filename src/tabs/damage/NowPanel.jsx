import { useMemo } from "react";
import { useApp } from "../../store/useApp.js";
import { bonusesNow, NOW_KEYS, NOW_EXTRA } from "../../lib/damage/now.js";
import { gainLabel } from "../../lib/damage/steps.js";
import { useT } from "../../i18n/index.jsx";

const num = v => String(Math.round(v * 100) / 100);

// A test: the player's bonuses added up from what the card says they have (lib/damage/now.js), next to what they
// typed under "Your bonuses now", and which source gives what. It changes nothing; it is there to see how close the
// page can get to the character window.
export default function NowPanel() {
  const t = useT();
  const settings = useApp(s => s.settings);
  const data = useApp(s => s.data);
  const now = useMemo(() => bonusesNow(data.extra, data.damage, settings, { byName: data.byName }), [settings, data]);
  const typed = settings.ext.stats;
  const name = k => t(gainLabel(k).key, undefined, k);
  // what is listed with its source only: "+120 Attack value", "+10 Attack speed", "+5% Chance of critical hit"
  const extra = (k, v) => "+" + num(v) + gainLabel(k).unit + " " + (k === "attack" ? t("dmg.now.attack") : name(k));

  return (
    <div className="pad dmg-now" id="dmg-now">
      <h3>{t("dmg.now.title")}</h3>
      <p className="sub dmg-extra">{t("dmg.now.help")}</p>
      <div className="dmg-now-body">
        <table className="dmg-now-table">
          <thead>
            <tr><th scope="col" /><th scope="col" className="num">{t("dmg.now.calc")}</th><th scope="col" className="num">{t("dmg.now.typed")}</th><th scope="col" className="num">{t("dmg.now.rest")}</th></tr>
          </thead>
          <tbody>
            {NOW_KEYS.map(k => {
              const rest = Math.round(((typed[k] || 0) - now.total[k]) * 100) / 100;
              return (
                <tr key={k} id={"dmg-now-" + k}>
                  <th scope="row">{name(k)}</th>
                  <td className="num dmg-now-calc">{num(now.total[k])}%</td>
                  <td className="num">{num(typed[k] || 0)}%</td>
                  {/* below zero: the page counts more than the window shows, so something here is wrong */}
                  <td className={"num" + (rest < 0 ? " bad" : "")}>{rest > 0 ? "+" : ""}{num(rest)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="dmg-now-from">
          <h4>{t("dmg.now.from")}</h4>
          {now.parts.length === 0 ? <p className="mute">{t("dmg.now.nothing")}</p> : (
            <ul>
              {now.parts.map(p => (
                <li key={p.source} id={"dmg-now-src-" + p.source}>
                  <b>{t("dmg.now.src." + p.source)}</b>
                  <span>{NOW_KEYS.filter(k => p.gain[k]).map(k => "+" + num(p.gain[k]) + "% " + name(k)).concat(NOW_EXTRA.filter(k => p.gain[k]).map(k => extra(k, p.gain[k]))).join(", ")}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
