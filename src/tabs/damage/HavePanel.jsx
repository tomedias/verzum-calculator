import { useState } from "react";
import { useApp } from "../../store/useApp.js";
import LevelSelect from "../../components/LevelSelect.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { PASSIVE_LEVELS } from "../../lib/bills.js";
import { sectionOf, permanentItems, bonusSections, gainLabel, tileName, attackMiddle, SECTIONS } from "../../lib/damage/steps.js";
import Icon from "../../components/Icon.jsx";
import { parseNum, short } from "../../lib/format.js";
import EquipPanel from "./EquipPanel.jsx";
import CopyCode from "../../components/CopyCode.jsx";
import NowPanel from "./NowPanel.jsx";
import { useT, useName } from "../../i18n/index.jsx";

const SKILL_LEVELS = k => [k].concat(Array.from({ length: 10 }, (_, i) => String(i + 1)));
const MOUNT_LEVELS = Array.from({ length: 31 }, (_, i) => String(i));   // index = level; 0 is not offered
const raise = (pair, v) => { pair[0] = v; if (pair[1] < v) pair[1] = v; };   // keep the other tabs' target at or above it

// "What you have": reads and writes the same settings the Pet, Mount, Biologist and Passives tabs use (the current
// level, `[0]`), plus the Damage tab's own (level, pet level, rank, permanent items, Skill Master).
const STAT_KEYS = ["monsters", "metins", "bosses", "dungeons", "avg", "mm"];
const CRIT_KEYS = ["crit", "critDmg"];   // the chance of a critical hit (it may be above 100%) and the critical attack bonus
const POINT_KEYS = ["str", "int", "dex", "vit"];   // not %: stat points
const ATTACK_KEYS = ["atkMin", "atkMax"];   // the attack range of the character window; the page counts its middle (stats.attack)

export default function HavePanel() {
  const t = useT();
  const n = useName();
  const E = useApp(s => s.settings.ext);
  const budget = useApp(s => s.settings.budget);
  const X = useApp(s => s.data.extra);
  const damage = useApp(s => s.data.damage);
  const canCompare = useApp(s => s.data.site.tabs.includes("compare"));   // the site offers the Compare tab
  const { update } = useApp.getState();
  // Being tried out, so for admins only: the bonuses added up (NowPanel, under the card)
  const beta = useApp(s => s.db.admin);
  const [showNow, setShowNow] = useState(false);
  const whole = (lo, hi, set) => text => { const v = Math.floor(+text); if (v >= lo && v <= hi) update(s => set(s.ext, v)); };
  const row = (label, control, key) => <label className="dmg-field" key={key}><span>{label}</span>{control}</label>;
  const choice = (id, value, labels, set) => <LevelSelect id={id} labels={labels} value={value} onChange={v => update(s => set(s.ext, v))} />;
  const locked = t("pet.locked");

  return (
    <section className="card dmg-have" aria-label={t("dmg.have")}>
      <h2>{t("dmg.have")}</h2>
      <div className="pad dmg-grid">
        <div className="dmg-group dmg-group-wide">
          {row(t("dmg.level"), <CommitInput id="dmg-level" type="number" min="1" max="120" value={E.level} onCommit={whole(1, 120, (e, v) => { e.level = v; })} />)}
          {row(t("dmg.petLevel"), <CommitInput id="dmg-pet-level" type="number" min="1" max="120" value={E.petLevel} onCommit={whole(1, 120, (e, v) => { e.petLevel = v; })} />)}
          {row(t("dmg.rank"), choice("dmg-rank", E.rank, [t("dmg.rank0"), t("dmg.rank1"), t("dmg.rank2")], (e, v) => { e.rank = v; }))}
          {/* the same "Yang you have" as the Calculator's budget card: steps that cost more are set aside */}
          {row(t("dmg.budget"), <CommitInput id="dmg-budget" type="text" inputMode="decimal" placeholder={t("dmg.budgetPh")} value={budget > 0 ? short(budget) : ""}
            onCommit={text => { const v = parseNum(text); if (v === null) update(s => { s.budget = 0; }); else if (isFinite(v) && v >= 0) update(s => { s.budget = v; }); }} />)}
          <EquipPanel />
        </div>

        {/* the player's bonuses now: the damage gain of every step is worked out from these */}
        <div className="dmg-group">
          <h3>{t("dmg.stats")}</h3>
          <p className="sub dmg-extra">{t("dmg.statsHelp")}</p>
          {STAT_KEYS.concat(CRIT_KEYS).map(k => row(t("dmg.stat." + k), <span className="dmg-pct"><CommitInput id={"dmg-stat-" + k} type="number" step="any" value={E.stats[k]}
            onCommit={text => { const v = +text; if (text !== "" && isFinite(v)) update(s => { s.ext.stats[k] = v; }); }} /> %</span>, k))}
          <p className="sub dmg-extra">{t("dmg.critHelp")}</p>
          {/* a test, admins only: the same six bonuses added up from the rest of the card, shown under it */}
          {beta && <button type="button" className="btn dmg-now-button" id="dmg-now-button" aria-expanded={showNow} aria-controls="dmg-now" onClick={() => setShowNow(v => !v)}>{t(showNow ? "dmg.now.hide" : "dmg.now.button")}</button>}
          {/* attack and stat points: stat items (fish, jewellery) turn into attack and hit rating from these */}
          <p className="sub dmg-extra">{t("dmg.pointsHelp")}</p>
          {/* the attack as the window shows it, lowest to highest: the middle is worked out here and kept with them */}
          <div className="dmg-field" role="group" aria-label={t("dmg.stat.atkRange")}>
            <span>{t("dmg.stat.atkRange")}</span>
            <span className="dmg-range">
              {ATTACK_KEYS.map((k, i) => [i > 0 && <span key="to" aria-hidden="true">–</span>,
                <CommitInput key={k} id={"dmg-stat-" + k} type="number" step="1" min="0" aria-label={t("dmg.stat." + k)} value={E.stats[k]}
                  onCommit={text => { const v = Math.floor(+text); if (text !== "" && v >= 0) update(s => { const st = s.ext.stats; st[k] = v; st.attack = attackMiddle(st.atkMin, st.atkMax); }); }} />])}
            </span>
          </div>
          {E.stats.attack > 0 && <p className="sub dmg-extra" id="dmg-attack-middle">{t("dmg.atkAvg", { avg: E.stats.attack.toLocaleString("en-US", { maximumFractionDigits: 1 }) })}</p>}
          {POINT_KEYS.map(k => row(t("dmg.stat." + k), <CommitInput id={"dmg-stat-" + k} type="number" step="1" min="0" value={E.stats[k]}
            onCommit={text => { const v = Math.floor(+text); if (text !== "" && v >= 0) update(s => { s.ext.stats[k] = v; }); }} />, k))}
          {/* the skill group: its buffs count at P (lib/damage/rank.js GROUP_BUFFS); the class is chosen in the equipment */}
          {E.cls >= 0 && row(t("dmg.group"), <select className="sel" id="dmg-group" value={E.group} onChange={ev => update(s => { s.ext.group = +ev.target.value; })}>
            {[0, 1].map(g => <option key={g} value={g}>{t(`dmg.group.${E.cls}.${g}`)}</option>)}
          </select>)}
          {E.cls >= 0 && <p className="sub dmg-extra">{t(`dmg.groupBuff.${E.cls}.${E.group}`)}</p>}
        </div>

        <div className="dmg-group">
          <h3>{t("dmg.petSkills")}</h3>
          {X.skills.map((sk, i) => sectionOf(sk.bonus) && row(n(sk.name), choice("dmg-pet-" + i, E.skills[i][0], SKILL_LEVELS(locked), (e, v) => raise(e.skills[i], v)), i))}
          <h3>{t("dmg.skins")}</h3>
          {X.skins.map((sk, i) => sectionOf(sk.bonus) && (
            <label className="dmg-field dmg-check" key={i}><input type="checkbox" id={"dmg-skin-" + i} checked={!!E.ownSkins[i]} onChange={ev => update(s => { s.ext.ownSkins[i] = ev.target.checked; })} /><span>{n(sk.name)}</span></label>
          ))}
        </div>

        <div className="dmg-group">
          <h3>{t("dmg.mount")}</h3>
          {row(t("dmg.mountLevel"), <select className="sel" id="dmg-mount-level" value={E.mount.lv[0]} onChange={ev => update(s => raise(s.ext.mount.lv, +ev.target.value))}>{MOUNT_LEVELS.slice(1).map(l => <option key={l} value={l}>{l}</option>)}</select>)}
          {X.mount.skills.map((sk, i) => sectionOf(sk.bonus) && row(n(sk.name), choice("dmg-mount-" + i, E.mount.skills[i][0], SKILL_LEVELS(locked), (e, v) => raise(e.mount.skills[i], v)), i))}
          {row(t("dmg.bio"), (
            <select className="sel" id="dmg-bio" value={E.bio.from} onChange={ev => update(s => { const v = +ev.target.value; s.ext.bio.from = v; s.ext.bio.done = 0; if (s.ext.bio.to < v) s.ext.bio.to = Math.min(v, X.biology.length - 1); })}>
              {X.biology.map((m, i) => <option key={i} value={i}>{t("dmg.step.bio", { lv: m.level })}</option>)}
              <option value={X.biology.length}>{t("dmg.bioDone")}</option>
            </select>
          ))}
        </div>

        <div className="dmg-group">
          <h3>{t("dmg.passives")}</h3>
          {X.passives4.map(p => row(n(p.name), choice("dmg-passive-" + p.key, Math.min(E[p.key][0], 40), PASSIVE_LEVELS, (e, v) => raise(e[p.key], v)), p.key))}
          <h3>{t("dmg.perms")}</h3>
          {/* one icon per item: click to say you have it (✓) or not (✗); hovering shows the wiki tooltip */}
          <div className="dmg-perms" role="group" aria-label={t("dmg.perms")}>
            {permanentItems(damage).map(x => {
              const have = !!E.perms[x.name], secs = bonusSections(x.gain);
              const everywhere = secs.length === SECTIONS.length && SECTIONS.every(s => s in x.gain);
              const where = everywhere ? t("dmg.allSections") : secs.map(s => t(gainLabel(s).key, undefined, s)).join(", ");
              // what the tile says: what it adds (points for a stat, a percentage for the rest); an item that adds nothing
              // by itself (it only counts towards a set) shows its own name; its set is in the label read out for the tile
              const sets = x.sets.map(n).join(", ");
              // an item with several bonuses says each ("+20 Attack, +10 Attack speed"), but one that helps in every section
              const each = secs.map(s => "+" + x.gain[s] + gainLabel(s).unit + " " + t(gainLabel(s).key, undefined, s)).join(", ");
              const caption = !secs.length ? tileName(n(x.name)) : everywhere ? "+" + x.gain[secs[0]] + gainLabel(secs[0]).unit + " " + where : each;
              return (
                <button type="button" key={x.name} id={"dmg-perm-" + x.vnum} className={"dmg-perm" + (have ? " owned" : "")} aria-pressed={have}
                  aria-label={n(x.name) + (sets ? " (" + sets + ")" : "") + ": " + (have ? t("dmg.haveIt") : t("dmg.notYet"))}
                  onClick={() => update(st => { if (have) delete st.ext.perms[x.name]; else st.ext.perms[x.name] = true; })}>
                  <Icon name={x.name} size={36} vnum={x.vnum} />
                  <span className="dmg-mark" aria-hidden="true">{have ? "✓" : "✗"}</span>
                  <span className="dmg-perm-gain">{caption}</span>
                </button>
              );
            })}
          </div>
          <h3>{t("dmg.sets")}</h3>
          {/* Herbalist and Blessing of the Sea follow the items above; only Skill Master is ticked here */}
          {damage.sets.filter(s => s.needsText).map(s => (
            <label className="dmg-field dmg-check" key={s.name}><input type="checkbox" id={"dmg-set-" + s.name.replace(/\W+/g, "-")} checked={!!E.sets[s.name]} onChange={ev => update(st => { if (ev.target.checked) st.ext.sets[s.name] = true; else delete st.ext.sets[s.name]; })} /><span>{n(s.name)}</span></label>
          ))}
        </div>
      </div>
      {beta && showNow && <NowPanel />}
      {/* everything above as one line of text, for another player to paste on their Compare tab */}
      {canCompare && (
        <div className="pad cmp-share">
          <h3>{t("cmp.share")}</h3>
          <p className="sub dmg-extra">{t("cmp.shareHelp")} <a className="linkbtn" href="#compare">{t("tab.compare")}</a></p>
          <CopyCode />
        </div>
      )}
    </section>
  );
}
