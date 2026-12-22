import { Fragment } from "react";
import { useApp } from "../../store/useApp.js";
import { pct } from "../../lib/format.js";
import { luckWord, oneIn, isUnlucky, canFail } from "../../lib/unlucky.js";
import Icon from "../../components/Icon.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { useT, useName } from "../../i18n/index.jsx";

// A chance as text: "34%", "2.8%", "0.012%".
export function chanceText(c) {
  if (c >= 0.1) return Math.round(c * 100) + "%";
  if (c >= 0.001) return (c * 100).toFixed(1) + "%";
  if (c <= 0) return "0%";
  return Number((c * 100).toPrecision(2)) + "%";
}

// "about 1 in 35", or "less than 1 in a million".
export function OneIn({ chance }) {
  const t = useT();
  if (!(chance < 0.5)) return null;
  const n = oneIn(chance);
  return <span className="sub">{n === null ? t("luck.underMillion") : t("luck.oneIn", { n: n.toLocaleString("en-US") })}</span>;
}

export const wordClass = w => (isUnlucky(w) ? (w === "unlucky" ? "lw bad1" : "lw bad2") : w === "normal" ? "lw" : "lw good");

// One row per step the player went through: a fail box under each scroll (click the scroll that passed),
// the guarantee, the average fails, the chance of this many fails or more and a verdict word.
// blocked: some numbers are impossible, so nothing is worked out (sim is null) until they are fixed.
export default function FailsTable({ segs, mine, sim, blocked, onFail, onWon }) {
  const t = useT();
  const n = useName();
  const S = useApp(s => s.data.scrolls);
  const many = segs.length > 1;
  return (
    <table id="luck-fails">
      <thead>
        <tr>
          <th>{t("plan.upgrade")}</th>
          <th>{t("luck.failsPerScroll")}</th>
          <th className="num">{t("plan.failsUntil")}</th>
          <th className="num">{t("luck.avgFails")}</th>
          <th className="num">{t("luck.chanceOrMore")}</th>
          <th>{t("luck.verdict")}</th>
        </tr>
      </thead>
      <tbody>
        {segs.map((g, gi) => {
          const rows = mine.segs[gi].rows;
          const shown = g.steps.filter((_, j) => rows[j].show);
          if (!shown.length) return null;
          return (
            <Fragment key={g.item.n}>
              {many && <tr className="seghead"><td colSpan={6}><span className="name"><Icon name={g.item.n} size={26} /><b>{n(g.item.n)}</b></span></td></tr>}
              {g.steps.map((st, j) => {
                const x = rows[j];
                if (!x.show) return null;
                const tries = sim ? sim.avgTries[gi][j] : 0, fl = sim ? sim.avgFails[gi][j] : 0, passes = tries - fl;
                const avg = !blocked && passes > 1e-9 ? (fl / passes) * Math.max(1, x.S) : null;
                const word = blocked || x.bad || x.S === 0 ? null : luckWord(x.U, x.L);
                const notes = [];
                if (x.bad === "sure") notes.push(["n2", t("luck.noFail")]);
                if (x.bad === "tooMany") {
                  // Noble's rising chance can reach 100% before the guarantee: say which limit was passed
                  notes.push(["n2", x.nobleOver
                    ? t("luck.tooManyNoble", { k: st.nobleMax, max: x.maxNoble })
                    : t("luck.tooMany", { n: st.n, max: x.maxG })]);
                }
                if (x.bad === "unreached") notes.push(["n2", t("luck.unreached")]);
                if (!st.inr && x.S > 0) notes.push(["", t("luck.redo")]);
                if (j === 0 && mine.segs[gi].reverts > 0) notes.push(["", t("luck.revert", { n: mine.segs[gi].reverts, prev: n(g.item.prev.n) })]);
                const from = st.j, to = st.j + 1;
                return (
                  <Fragment key={j}>
                    <tr className={(notes.length ? "haznote" : "") + (st.inr ? "" : " redo")}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <b>+{from} → +{to}</b>
                        {!blocked && x.S > 1 && <span className="sub">{t("luck.passes", { n: x.S })}</span>}
                      </td>
                      <td>
                        {g.noScroll ? (
                          <div className="lf"><div className="lfs">
                            <span className="lchance">{pct(st.p[0])}</span>
                            <CommitInput className="pity" type="number" min="0" step="1" placeholder={canFail(st, 0) ? "0" : "–"} disabled={!canFail(st, 0)} value={x.f[0] || ""} aria-label={t("luck.ariaFails", { scroll: t("luck.fails"), from, to })} onCommit={v => onFail(g.item.n, st.j, 0, v)} />
                          </div></div>
                        ) : (
                          <div className={"lf" + (x.bad ? " bad" : "")}>
                            {S.map((sc, k) => {
                              const on = st.pos[k], fails = canFail(st, k);
                              return (
                                <div key={k} className={"lfs" + (x.won === k ? " won" : "") + (on ? "" : " off")}>
                                  <button type="button" disabled={!on} aria-pressed={x.won === k} title={t("luck.passedWith", { scroll: n(sc) })}
                                    aria-label={t("luck.ariaPassed", { scroll: n(sc), from, to })} onClick={() => onWon(g.item.n, st.j, k, x.won, x.wonSet)}>
                                    <Icon name={sc} size={26} />
                                  </button>
                                  <span className="lchance">{pct(st.p[k])}</span>
                                  <CommitInput className="pity" type="number" min="0" step="1" placeholder={fails ? "0" : "–"} disabled={!fails} value={x.f[k] || ""} title={on && !fails ? t("luck.noFail") : undefined}
                                    aria-label={t("luck.ariaFails", { scroll: n(sc), from, to })} onCommit={v => onFail(g.item.n, st.j, k, v)} />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </td>
                      <td className="num">{st.n >= 1 ? st.n : "–"}</td>
                      <td className="num">{avg === null ? "–" : avg.toFixed(1)}</td>
                      <td className="num">{word ? <>{chanceText(x.U)}<OneIn chance={x.U} /></> : "–"}</td>
                      <td>{word ? <span className={wordClass(word)}>{t("luck.word." + word)}</span> : "–"}</td>
                    </tr>
                    {notes.map(([cls, text], i) => (
                      <tr key={i} className="note"><td></td><td colSpan={5} className={cls}>{text}</td></tr>
                    ))}
                  </Fragment>
                );
              })}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
