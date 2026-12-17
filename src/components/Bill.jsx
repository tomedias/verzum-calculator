import Icon from "./Icon.jsx";
import Yang from "./Yang.jsx";
import HaveInput, { clearHave } from "./HaveInput.jsx";
import { full, short, qty } from "../lib/format.js";
import { useApp } from "../store/useApp.js";
import { useT } from "../i18n/index.jsx";
import { AgeTag, StaleNote } from "./Freshness.jsx";
import { useName } from "../i18n/index.jsx";

// The totals panel on the right of the Pet, Passives, Mount, Biologist and Crafting tabs.
// "You have" is the user's stock of each item: it is kept in this browser and shared by every tab,
// and only what is still missing is paid for.
export default function Bill({ id, bill, px, empty }) {
  const t = useT();
  const nm = useName();
  const have = useApp(s => s.settings.have);
  const names = Object.keys(bill.need).filter(n => bill.need[n] > 1e-9).sort((a, c) => nm(a).localeCompare(nm(c)));

  const owned = n => Math.min(+have[n] || 0, bill.need[n]);
  const saved = names.reduce((s, n) => s + owned(n) * px(n), 0);
  const total = bill.total - saved;
  const anyHave = names.some(n => owned(n) > 0);


  return (
    <div id={id}>
      <div className="pad">
        <div className="mute">{anyHave ? t("bill.stillToPay") : t("common.total")}</div>
        <div className="bigtotal">{short(total)}</div>
        <div className="mute">{full(total)} Yang</div>
        {saved > 0.5 && (
          <div className="havesave">
            {t("bill.youHaveWorth", { short: short(saved) })} <s>{short(bill.total)}</s>
          </div>
        )}
        <StaleNote names={names.filter(n => bill.need[n] - owned(n) > 1e-9)} />
      </div>
      {!names.length && !bill.yang ? (
        <p className="pad mute" style={{ paddingTop: 0 }}>{empty}</p>
      ) : (
        <div className="scrollx">
          <table>
            <thead>
              <tr>
                <th>{t("bill.collect")}</th>
                <th className="num">{t("bill.amount")}</th>
                <th className="num" title={t("bill.haveHelp")}>{t("bill.have")}</th>
                <th className="num">{t("common.cost")}</th>
              </tr>
            </thead>
            <tbody>
              {names.map(n => {
                const p = px(n), need = bill.need[n], h = owned(n), left = need - h, done = left < 1e-9;
                return (
                  <tr key={n} className={done ? "got" : ""}>
                    <td><span className="name"><Icon name={n} size={26} />{nm(n)}</span></td>
                    <td className="num">
                      {h > 0 && !done ? <>{qty(left)}<span className="sub">{t("bill.ofNeed", { n: qty(need) })}</span></> : qty(need)}
                    </td>
                    <td className="num"><HaveInput name={n} done={done} /></td>
                    <td className="num">
                      {p ? <>{done ? <span className="mute">—</span> : <Yang n={left * p} />}<span className="sub">{t("bill.each", { short: short(p) })}<AgeTag name={n} /></span></>
                        : n === "Blessing scroll" ? <a href="#scrolls">{t("common.free")}</a> : <a className="miss" href="#prices">{t("common.noPrice")}</a>}
                    </td>
                  </tr>
                );
              })}
              <tr><td><b>{t("bill.fees")}</b></td><td></td><td></td><td className="num"><Yang n={bill.yang} /></td></tr>
              <tr><td><b>{t("common.total")}</b></td><td></td><td></td><td className="num"><b><Yang n={total} /></b></td></tr>
            </tbody>
          </table>
          {anyHave && (
            <p className="pad" style={{ margin: 0, textAlign: "right" }}>
              <button type="button" className="linkbtn" onClick={() => clearHave(names)}>{t("bill.clearHave")}</button>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
