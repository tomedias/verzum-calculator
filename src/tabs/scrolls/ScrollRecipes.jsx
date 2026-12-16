import { useApp } from "../../store/useApp.js";
import { scrolls as S } from "../../data/defaults.js";
import { scrollCosts } from "../../lib/logic.js";
import { parseNum, short } from "../../lib/format.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import CommitInput from "../../components/CommitInput.jsx";
import { useT } from "../../i18n/index.jsx";
import { useName } from "../../i18n/index.jsx";

// What each scroll costs to craft. Quantities can be edited, and a scroll can be given a price of its own.
export default function ScrollRecipes() {
  const t = useT();
  const n = useName();
  const s = useApp(st => st.settings);
  const { setRecipeQty, update } = useApp.getState();
  const cost = scrollCosts({ prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, own: s.own });

  const setQty = (k, a, b) => text => {
    const n = parseNum(text);
    if (n !== null && isFinite(n) && n >= 0) setRecipeQty(k, a, b, n);
  };
  const setOwn = k => text => {
    const n = parseNum(text);
    update(st => { if (n === null || Number.isNaN(n) || n < 0) delete st.own[k]; else st.own[k] = n; });
  };

  return (
    <table id="scroll-table">
      <thead><tr><th>{t("sum.scroll")}</th><th>{t("scr.recipes")}</th><th>{t("scr.ownPrice")}</th><th className="num">{t("scr.priceUsed")}</th></tr></thead>
      <tbody>
        {S.map((name, k) => {
          const rec = s.recipes.find(r => r.s === k), d = cost.detail[k], own = s.own[k];
          const hasOwn = own !== undefined && own !== null && own !== "";
          return (
            <tr key={k}>
              <td><span className="name"><Icon name={name} size={30} /><span><b>{n(name)}</b><span className="sub" style={{ whiteSpace: "normal", maxWidth: "30ch" }}>{t("scr.what" + k)}</span></span></span></td>
              <td style={{ display: "grid", gap: 6 }}>
                {rec ? rec.opts.map((o, a) => (
                  <div className="recipe" key={a}>
                    <span className="tag">{rec.opts.length > 1 ? t("scr.recipeN", { letter: "AB"[a] }) : t("scr.recipe")}</span>
                    {o.map((x, b) => (
                      <label key={b} htmlFor={`rq-${k}-${a}-${b}`}>
                        {x[0] !== "Yang" && <Icon name={x[0]} size={24} />}
                        <CommitInput className="fld" id={`rq-${k}-${a}-${b}`} value={x[0] === "Yang" ? short(x[1]) : x[1]} onCommit={setQty(k, a, b)} />
                        {n(x[0])}
                      </label>
                    ))}
                    <span className="mute">= <Yang n={d.opts[a]} />{!d.own && d.best === a && rec.opts.length > 1 ? t("scr.cheaper") : ""}</span>
                  </div>
                )) : <span className="mute">{t("scr.setUnderRules")}</span>}
              </td>
              <td>{rec && <CommitInput className="fld" style={{ width: 110 }} id={"own-" + k} placeholder={t("scr.optional")} value={hasOwn ? short(+own) : ""} aria-label={t("scr.ariaOwn", { name: n(name) })} onCommit={setOwn(k)} />}</td>
              <td className="num"><b><Yang n={cost.c[k]} /></b></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
