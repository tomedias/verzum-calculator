import { Fragment } from "react";
import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { full, short, pct } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import Chips from "../../components/Chips.jsx";
import CommitInput from "../../components/CommitInput.jsx";

// Why a row deserves a remark, and how serious it is: "n2" impossible (red), "n1" expensive (orange), "" plain.
function noteFor(x, r, it, R) {
  if (x.flag === 2) return ["n2", `Not possible: ${x.pick === 1 ? "Scroll of War only works up to +" + R.warMax : "Noble Scroll only works on items up to level " + R.nobleMax}. ${S[x.rec]} is used instead.`];
  if (x.flag === 1) return ["n1", `Expensive choice: one pass of this step averages ${full(x.extra)} Yang more than with ${S[x.rec]}.`];
  if (x.pity >= 1 && !x.pcase) return ["", `The guarantee only counts with ${R.magicPity ? "Noble Scroll or Magic Stone" : "Noble Scroll"}.`];
  if (x.j < r.frm && x.N > 0) return ["", "Below your current level: only used if the item drops back here."];
  if (x.revert) return ["", `A fail here turns the item back into ${it.prev.n}, and the evolution (${short(r.prevCost)}) has to be paid again. That is counted in the average.`];
  return ["", ""];
}

function whatAFailDoes(x, it) {
  if (x.pu >= 1) return "Cannot fail";
  if (x.revert) return `Fail turns it back into ${it.prev.n}`;
  if (x.back && x.j > 0) return `Fail drops to +${x.j - 1}`;
  return `Fail stays at +${x.j}` + (x.pcase && x.pity >= 1 ? `, sure after ${x.pity}` : "");
}

// One row per upgrade step, with the scroll picker and the guarantee box.
export default function PlanTable({ item: it, result: r }) {
  const R = useApp(s => s.settings.rules);
  const { togglePick, setPity } = useApp.getState();
  const mats = useApp(s => s.data.allm);
  const named = list => list.map(([i, q]) => [mats[i], q]);

  return (
    <table id="plan">
      <thead>
        <tr><th>Upgrade</th><th className="num">Chance</th><th className="num">Cost per try</th><th>Recommended</th><th>Your scroll</th><th>Fails until guaranteed</th><th>With your scroll</th><th className="num">Avg tries</th><th className="num">Avg cost</th><th className="num">Max cost</th><th>Materials per try</th></tr>
      </thead>
      <tbody>
        {r.rows.map(x => {
          const j = x.j, [noteClass, note] = noteFor(x, r, it, R), dim = x.N > 0 ? "" : " dim";
          return (
            <Fragment key={j}>
              <tr className={(note ? "haznote" : "") + dim}>
                <td style={{ whiteSpace: "nowrap" }}>
                  <b>+{j} → +{j + 1}</b>
                  {it.need && <span className="sub">{it.need[j]} {it.needLabel.replace(" needed", "").toLowerCase()}</span>}
                </td>
                <td className="num">{pct(x.p)}</td>
                <td className="num"><Yang n={x.m} /></td>
                {it.noScroll ? <>
                  <td colSpan={2} className="mute">Uses its own scroll, listed under materials</td>
                  <td></td>
                </> : <>
                  <td><span className="rec"><Icon name={S[x.rec]} size={26} />{S[x.rec]}</span></td>
                  <td>
                    <div className={"pick f" + x.flag} role="group" aria-label={`Your scroll for +${j} to +${j + 1}`}>
                      {S.map((s, k) => (
                        <button key={k} type="button" data-lv={j} data-scroll={k} aria-pressed={x.pick === k} title={s + (x.pos[k] ? "" : " (not possible here)")} onClick={() => togglePick(j, k)}>
                          <Icon name={s} size={26} />
                        </button>
                      ))}
                    </div>
                  </td>
                  <td>
                    <CommitInput className="pity" type="number" min="-1" step="1" id={"pity-" + j} value={x.pity} aria-label={`Fails until guaranteed for +${j} to +${j + 1}`} onCommit={t => setPity(j, Math.floor(+t))} />
                  </td>
                </>}
                <td style={{ whiteSpace: "nowrap" }}>
                  {pct(x.pu)}{!it.noScroll && <>, scroll <Yang n={x.cu} /></>}
                  <span className="sub" style={{ whiteSpace: "normal", maxWidth: "26ch" }}>{whatAFailDoes(x, it)}</span>
                </td>
                <td className="num">{x.N > 0 ? x.N.toFixed(2) : "–"}</td>
                <td className="num">{x.N > 0 ? <Yang n={x.avg} /> : "–"}</td>
                <td className="num">{x.maxc === null ? "No limit" : <Yang n={x.maxc} />}</td>
                <td><Chips items={named(x.mats)} /></td>
              </tr>
              {note && <tr className={"note" + dim}><td></td><td colSpan={10} className={noteClass}>{note}</td></tr>}
            </Fragment>
          );
        })}
        {r.evo && (
          <tr>
            <td><b>Evolve</b><span className="sub">into {it.evo}</span></td>
            <td className="num">{pct(r.evo.p)}</td>
            <td className="num"><Yang n={r.evo.m} /></td>
            <td><span className="rec"><Icon name={S[0]} size={26} />{S[0]}</span></td>
            <td className="mute">Always a Blessing Scroll</td>
            <td></td>
            <td>100%, scroll <Yang n={r.evo.cu} /><span className="sub">Cannot fail</span></td>
            <td className="num">1.00</td>
            <td className="num"><Yang n={r.evo.m + r.evo.cu} /></td>
            <td className="num"><Yang n={r.evo.m + r.evo.cu} /></td>
            <td><Chips items={named(r.evo.mats)} /></td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
