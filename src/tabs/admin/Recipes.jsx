// Admin: the scroll recipes, and the recipes of the crafted helpers and books (Passives tab).
import { useApp } from "../../store/useApp.js";
import { useAdmin, current } from "../../store/admin.js";
import { scrolls as S } from "../../data/defaults.js";
import { priceOf } from "../../lib/bills.js";
import Icon from "../../components/Icon.jsx";
import Yang from "../../components/Yang.jsx";
import { useT, useName } from "../../i18n/index.jsx";
import { Ingredients, CardTools, NumField, Row, TextField, moveIn } from "./fields.jsx";

const cost = (items, px) => items.reduce((s, [n, q]) => s + q * px(n), 0);
const cheapest = (opts, px) => opts.reduce((b, o, i) => (cost(o, px) < cost(opts[b], px) ? i : b), 0);

// One list of alternative recipes, each a list of ingredients. The cheapest is marked, as the page uses it.
function RecipeList({ opts, was, onChange, px, idBase, label = i => "ABCDEFGH"[i] }) {
  const t = useT();
  const best = opts.length > 1 ? cheapest(opts, px) : -1;
  const set = (i, v) => onChange(opts.map((o, k) => (k === i ? v : o)));
  return (
    <div className="adm-opts">
      {opts.map((o, i) => (
        <div className={"adm-opt" + (i === best ? " best" : "")} key={i}>
          <div className="adm-opt-head">
            <span className="tag">{t("scr.recipeN", { letter: label(i) })}</span>
            {i === best && <span className="adm-best">{t("adm.cheapest")}</span>}
            <CardTools index={i} count={opts.length} minCount={1}
              onMove={d => { const l = opts.slice(); moveIn(l, i, d); onChange(l); }}
              onCopy={() => { const l = opts.slice(); l.splice(i + 1, 0, JSON.parse(JSON.stringify(o))); onChange(l); }}
              onRemove={() => onChange(opts.filter((_, k) => k !== i))} />
          </div>
          <Ingredients idBase={idBase && `${idBase}-${i}`} items={o} was={was && was[i]} onChange={v => set(i, v)} px={px} />
        </div>
      ))}
      <button type="button" className="adm-add" onClick={() => onChange(opts.concat([opts.length ? JSON.parse(JSON.stringify(opts[opts.length - 1])) : [["Gaya", 1]]]))}>+ {t("adm.addRecipe")}</button>
    </div>
  );
}

export function ScrollRecipes() {
  const t = useT();
  const n = useName();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const settings = useApp(s => s.settings);
  const { edit } = useAdmin.getState();
  const recipes = current(draft, published, "recipes");
  const px = priceOf(settings);
  return (
    <div className="adm-cards">
      {recipes.map((r, ri) => {
        const was = (published.recipes.find(x => x.s === r.s) || {}).opts;
        const opts = r.opts;
        const best = opts.length ? cheapest(opts, px) : 0;
        return (
          <section className="adm-card" key={r.s} id={"adm-recipe-" + r.s}>
            <header>
              <Icon name={S[r.s]} size={32} />
              <h3>{n(S[r.s])}</h3>
              {opts.length > 0 && <span className="adm-price">{t("adm.costsNow")} <b><Yang n={cost(opts[best], px)} /></b></span>}
            </header>
            <RecipeList idBase={"rec-" + r.s} opts={opts} was={was} px={px} onChange={v => edit("recipes", rs => { rs[ri].opts = v; })} />
          </section>
        );
      })}
      <p className="mute adm-foot">{t("adm.recipesHelp")}</p>
    </div>
  );
}

export function CraftedRecipes() {
  const t = useT();
  const n = useName();
  const draft = useAdmin(s => s.draft);
  const published = useApp(s => s.published);
  const settings = useApp(s => s.settings);
  const { edit } = useAdmin.getState();
  const X = current(draft, published, "extra"), P = published.extra;
  const px = priceOf(settings);
  const bookNames = [t("crafted.bookM1"), t("crafted.bookG1"), t("crafted.bookP")];
  return (
    <div className="adm-cards">
      {[["crp", "Concentrated reading (Passive)"], ["esp", "Exorcism scroll (Passive)"]].map(([key, name]) => (
        <section className="adm-card" key={key} id={"adm-" + key}>
          <header><Icon name={name} size={32} /><h3>{n(name)}</h3></header>
          <RecipeList idBase={"x-" + key} opts={X[key]} was={P[key]} px={px} label={i => i + 1} onChange={v => edit("extra", x => { x[key] = v; })} />
        </section>
      ))}
      <section className="adm-card" id="adm-pbooks">
        <header><Icon name="Brave warrior book (M)" size={32} /><h3>{t("adm.passiveBooks")}</h3></header>
        <div className="adm-opts">
          {X.pbooks.map((items, i) => (
            <div className="adm-opt" key={i}>
              <div className="adm-opt-head"><span className="tag">{bookNames[i] || "#" + (i + 1)}</span></div>
              <Ingredients idBase={"x-pb-" + i} items={items} was={P.pbooks[i]} px={px} onChange={v => edit("extra", x => { x.pbooks[i] = v; })} />
            </div>
          ))}
        </div>
      </section>
      <section className="adm-card" id="adm-book">
        <header><Icon name="Fisherman Book" size={32} /><h3>{t("crafted.profBook")}</h3></header>
        <Row label={t("adm.bookPages")}><NumField id="x-book-pages" kind="int" value={X.book.pages} was={P.book.pages} onChange={v => edit("extra", x => { x.book.pages = v; })} /></Row>
        <Row label={t("adm.bookYang")}><NumField id="x-book-yang" kind="yang" value={X.book.yang} was={P.book.yang} onChange={v => edit("extra", x => { x.book.yang = v; })} /></Row>
        <Row label={t("adm.bookGems")} hint={t("adm.bookGemsHint")}>
          <span className="adm-gems">
            {X.book.gems.map((g, i) => (
              <span className="adm-gem" key={i}>
                <Icon name={g} size={22} />
                <TextField label={t("adm.ingredient")} list="adm-mats" value={g} was={P.book.gems[i]} onChange={v => v.trim() && edit("extra", x => { x.book.gems[i] = v.trim(); })} />
                <button type="button" className="adm-del" aria-label={t("adm.remove")} disabled={X.book.gems.length <= 1} onClick={() => edit("extra", x => { x.book.gems.splice(i, 1); })}>×</button>
              </span>
            ))}
            <button type="button" className="adm-add" onClick={() => edit("extra", x => { x.book.gems.push("Ruby Gemstone"); })}>+ {t("adm.addGem")}</button>
          </span>
        </Row>
      </section>
    </div>
  );
}
