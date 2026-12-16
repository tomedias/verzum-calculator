import { useApp } from "../store/useApp.js";
import { priceOf, bill } from "../lib/bills.js";
import { craftPlan } from "../lib/craft.js";
import { parseNum, short, qty } from "../lib/format.js";
import Yang from "../components/Yang.jsx";
import Icon from "../components/Icon.jsx";
import Bill from "../components/Bill.jsx";
import CommitInput from "../components/CommitInput.jsx";
import { useT, useName } from "../i18n/index.jsx";

const help = { paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "85ch" };

export default function Craft() {
  const t = useT();
  const n = useName();
  const settings = useApp(s => s.settings);
  const allm = useApp(s => s.data.allm);
  const { update, setPrice } = useApp.getState();
  const C = settings.ext.craft, px = priceOf(settings);
  const plan = craftPlan(C);
  const b = bill(plan.lines, px);

  // Every priced material, sorted by the name shown in the current language.
  const choices = ["Gaya", ...allm].sort((a, c) => n(a).localeCompare(n(c)));
  const options = choices.map(m => <option key={m} value={m}>{n(m)}</option>);
  const setRow = (i, fn) => update(s => { fn(s.ext.craft.rows[i]); });

  // Reads a Yang amount ("250k", "1.5kk"); a number that makes no sense is ignored and the box snaps back.
  const yangInput = (id, value, aria, onValue, width = 130) => (
    <CommitInput className="fld" style={{ width }} id={id} inputMode="decimal" aria-label={aria} value={value ? short(value) : ""} placeholder="0"
      onCommit={text => { const v = parseNum(text); if (v === null) onValue(0); else if (v >= 0) onValue(v); }} />
  );

  const rows = C.rows.map(([name, count], i) => {
    const p = px(name);
    return (
      <tr key={i}>
        <td>
          <span className="name">
            <Icon name={name} size={26} />
            <select className="sel" style={{ maxWidth: 220 }} id={"craft-item-" + i} value={name} aria-label={t("craft.material")} onChange={ev => setRow(i, r => { r[0] = ev.target.value; })}>{options}</select>
          </span>
        </td>
        <td className="num">
          <CommitInput className="fld" style={{ width: 60 }} id={"craft-qty-" + i} inputMode="decimal" aria-label={t("craft.qty")} value={count}
            onCommit={text => { const v = parseNum(text); if (v > 0) setRow(i, r => { r[1] = v; }); }} />
        </td>
        <td className="num">{yangInput("craft-price-" + i, p, t("bill.priceEach") + ": " + n(name), v => setPrice(name, v), 90)}</td>
        <td className="num">{p ? <Yang n={p * count} /> : <a className="miss" href="#prices">{t("common.noPrice")}</a>}</td>
        <td className="num">
          <button type="button" className="chip" id={"craft-del-" + i} title={t("craft.remove")} aria-label={t("craft.remove") + ": " + n(name)}
            onClick={() => update(s => { s.ext.craft.rows.splice(i, 1); })}>×</button>
        </td>
      </tr>
    );
  });

  const perTry = C.yang + C.rows.reduce((s, [name, count]) => s + px(name) * count, 0);

  return (
    <>
      <h2 style={{ fontSize: 28 }}>{t("craft.title")}</h2>
      <p className="intro mute">{t("craft.intro")}</p>
      <div className="sys">
        <div className="stack">
          <section className="card">
            <h2>{t("craft.materials")}</h2>
            <p className="pad mute" style={help}>{t("craft.materialsHelp")}</p>
            <div className="scrollx">
              <table id="craft-materials">
                <thead><tr>
                  <th>{t("craft.material")}</th><th className="num">{t("craft.qty")}</th><th className="num">{t("bill.priceEach")}</th>
                  <th className="num">{t("common.cost")}</th><th></th>
                </tr></thead>
                <tbody>
                  {rows}
                  <tr>
                    <td colSpan={5}>
                      <select className="sel" id="craft-add" value="" aria-label={t("craft.add")}
                        onChange={ev => { const m = ev.target.value; if (m) update(s => { s.ext.craft.rows.push([m, 1]); }); }}>
                        <option value="">{t("craft.add")}</option>
                        {options}
                      </select>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <h2>{t("craft.settings")}</h2>
            <div className="scrollx">
              <table id="craft-settings">
                <tbody>
                  <tr><td><b>{t("craft.fee")}</b></td><td>{yangInput("craft-fee", C.yang, t("craft.fee"), v => update(s => { s.ext.craft.yang = v; }))}</td></tr>
                  <tr>
                    <td><b>{t("craft.chance")}</b></td>
                    <td>
                      <CommitInput className="fld" style={{ width: 70 }} id="craft-chance" inputMode="decimal" aria-label={t("craft.chance")} value={Math.round(C.chance * 1000) / 10}
                        onCommit={text => { const v = parseFloat(String(text).replace(",", ".").replace("%", "")); if (v > 0 && v <= 100) update(s => { s.ext.craft.chance = v / 100; }); }} />
                      <span className="mute"> %</span>
                    </td>
                  </tr>
                  <tr>
                    <td><b>{t("craft.count")}</b></td>
                    <td>
                      <CommitInput className="fld" style={{ width: 70 }} id="craft-count" inputMode="numeric" aria-label={t("craft.count")} value={C.count}
                        onCommit={text => { const v = Math.floor(+text); if (v >= 0) update(s => { s.ext.craft.count = v; }); }} />
                    </td>
                  </tr>
                  <tr><td><b>{t("craft.perTry")}</b></td><td id="craft-per-try"><Yang n={perTry} /> Yang</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
        <aside className="card bill" aria-label={t("craft.billAria")}>
          <Bill id="craft-bill" bill={b} px={px} empty={t("craft.empty")} />
          {plan.lines.length > 0 && (
            <p className="pad mute" id="craft-summary" style={{ paddingTop: 0 }}>
              {t("craft.summaryTries", { n: qty(plan.tries) })}{" "}
              {C.count > 0 && t("craft.summaryEach", { yang: short(b.total / C.count) })}
            </p>
          )}
        </aside>
      </div>
    </>
  );
}
