import { Fragment } from "react";
import { useApp } from "../../store/useApp.js";
import { full, short, pct } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import Chips from "../../components/Chips.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { shownPity } from "../../lib/pity.js";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";
import { vnumFor } from "../../lib/wikiTip.js";

// Why a row deserves a remark, and how serious it is: "n2" impossible (red), "n1" expensive (orange), "" plain.
function noteFor(x, r, it, R, S, t, n) {
  if (x.flag === 2) return ["n2", x.pick === 1 ? t("plan.note.warLimit", { max: R.warMax, rec: n(S[x.rec]) }) : t("plan.note.nobleLimit", { max: R.nobleMax, rec: n(S[x.rec]) })];
  if (x.flag === 1) return ["n1", t("plan.note.expensive", { extra: full(x.extra), rec: n(S[x.rec]) })];
  if (x.pity >= 1 && !x.pcase) return ["", t(R.magicPity ? "plan.note.pityNobleMagic" : "plan.note.pityNoble")];
  if (x.j < r.frm && x.N > 0) return ["", t("plan.note.below")];
  if (x.revert) return ["", t("plan.note.revert", { prev: n(it.prev.n), cost: short(r.prevCost) })];
  return ["", ""];
}

// One row per upgrade step, with the scroll picker and the guarantee box; when the target is past an evolution,
// one block of rows per item, each ending with its evolution.
// onPity(item name, level, text) is called with what was typed in a guarantee box; the Calculator decides what to do with it.
export default function PlanTable({ result: R0, onPity }) {
  const t = useT();
  const n = useName();
  const R = useApp(s => s.settings.rules);
  const { togglePick } = useApp.getState();
  const mats = useApp(s => s.data.allm);
  const byName = useApp(s => s.data.byName);
  const vnums = useApp(s => s.data.vnums);
  const S = useApp(s => s.data.scrolls);
  const named = list => list.map(([i, q]) => [mats[i], q]);
  const many = R0.segs.length > 1;

  return (
    <table id="plan">
      <thead>
        <tr><th>{t("plan.upgrade")}</th><th className="num">{t("plan.chance")}</th><th className="num">{t("plan.costPerTry")}</th><th>{t("plan.recommended")}</th><th>{t("plan.yourScroll")}</th><th>{t("plan.failsUntil")}</th><th>{t("plan.withYours")}</th><th className="num">{t("plan.avgTries")}</th><th className="num">{t("plan.avgCost")}</th><th className="num">{t("plan.maxCost")}</th><th>{t("plan.matsPerTry")}</th></tr>
      </thead>
      <tbody>
        {R0.segs.map(({ item: it, r }, g) => {
          const id = j => (g ? g + "-" : "") + j;
          return (
            <Fragment key={it.n}>
              {many && (
                <tr className="seghead"><td colSpan={11}><span className="name"><Icon name={it.n} size={26} /><b>{n(it.n)}</b></span></td></tr>
              )}
              {r.rows.map(x => {
                const j = x.j, [noteClass, note] = noteFor(x, r, it, R, S, t, n), dim = x.N > 0 ? "" : " dim";
                return (
                  <Fragment key={j}>
                    <tr className={(note ? "haznote" : "") + dim}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {/* hovering (or tabbing to) the step shows the wiki tooltip of the level it reaches */}
                        <b className="tiplv" data-tip={vnumFor(it.n, j + 1, byName, vnums) || undefined} tabIndex={vnumFor(it.n, j + 1, byName, vnums) ? 0 : undefined}>+{j} → +{j + 1}</b>
                        {it.need && <span className="sub">{t("plan.need." + it.needLabel, { n: it.need[j] }, it.need[j] + " " + it.needLabel.replace(" needed", "").toLowerCase())}</span>}
                      </td>
                      <td className="num">{pct(x.p)}</td>
                      <td className="num" style={{ whiteSpace: "nowrap" }}><Yang n={x.m} />{!it.noScroll && x.cu > 0 && <span className="mute" title={t("plan.scroll")}> + <Yang n={x.cu} /></span>}</td>
                      {it.noScroll ? <>
                        <td colSpan={2} className="mute">{t("plan.ownScroll")}</td>
                        <td></td>
                      </> : <>
                        <td><span className="rec"><Icon name={S[x.rec]} size={26} />{n(S[x.rec])}</span></td>
                        <td>
                          <div className={"pick f" + x.flag} role="group" aria-label={t("plan.ariaPick", { from: j, to: j + 1 })}>
                            {S.map((s, k) => (
                              <button key={k} type="button" data-lv={j} data-scroll={k} aria-pressed={x.pick === k} title={n(s) + (x.pos[k] ? "" : t("plan.notPossibleHere"))} onClick={() => togglePick(j, k, it.n)}>
                                <Icon name={s} size={26} />
                              </button>
                            ))}
                          </div>
                        </td>
                        <td>
                          <CommitInput className="pity" type="number" min="0" step="1" id={"pity-" + id(j)} value={shownPity(x.pity)} aria-label={t("plan.ariaPity", { from: j, to: j + 1 })} onCommit={text => onPity(it.n, j, text)} />
                        </td>
                      </>}
                      <td style={{ whiteSpace: "nowrap" }}>{pct(x.pu)}{!it.noScroll && <>, {t("plan.scroll")} <Yang n={x.cu} /></>}</td>
                      <td className="num">{x.N > 0 ? x.N.toFixed(2) : "–"}</td>
                      <td className="num">{x.N > 0 ? <Yang n={x.avg} /> : "–"}</td>
                      <td className="num">{x.maxc === null ? t("common.noLimit") : <Yang n={x.maxc} />}</td>
                      <td><Chips items={named(x.mats)} /></td>
                    </tr>
                    {note && <tr className={"note" + dim}><td></td><td colSpan={10} className={noteClass}>{note}</td></tr>}
            </Fragment>
          );
        })}
        {r.evo && (
          <tr>
            <td><b>{t("plan.evolve")}</b><span className="sub">{t("plan.into", { name: n(it.evo) })}</span></td>
            <td className="num">{pct(r.evo.p)}</td>
            <td className="num" style={{ whiteSpace: "nowrap" }}><Yang n={r.evo.m} />{r.evo.cu > 0 && <span className="mute" title={t("plan.scroll")}> + <Yang n={r.evo.cu} /></span>}</td>
            <td><span className="rec"><Icon name={S[0]} size={26} />{n(S[0])}</span></td>
            <td className="mute">{t("plan.alwaysBlessing")}</td>
            <td></td>
            <td>100%, {t("plan.scroll")} <Yang n={r.evo.cu} /></td>
            <td className="num">1.00</td>
            <td className="num"><Yang n={r.evo.m + r.evo.cu} /></td>
            <td className="num"><Yang n={r.evo.m + r.evo.cu} /></td>
            <td><Chips items={named(r.evo.mats)} /></td>
          </tr>
        )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
