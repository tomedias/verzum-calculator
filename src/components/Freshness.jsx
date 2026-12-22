import { useApp } from "../store/useApp.js";
import { ageOf, isStale, stalePrices, ago } from "../lib/freshness.js";
import { useT } from "../i18n/index.jsx";

const PRICES_AS_OF = "2026-12-16";   // when the built-in prices were taken from the game

// How old the shared prices are, shown on the Prices tab and next to the totals. Nothing is shown unless the
// shared prices loaded: built-in prices have no date (the Prices tab says so once, with BuiltInNote).

const shared = s => s.db.on && s.db.status === "ok";
const when = (at, lang) => new Date(at).toLocaleString(lang === "pt" ? "pt-PT" : "en-GB", { dateStyle: "medium", timeStyle: "short" });

// The line under a price on the Prices tab: "updated 3 days ago", coloured by age. Editors also get a
// "Still right" button on an old or unchecked price: it keeps the price as it is but marks it to be saved again,
// which stamps it with today's date.
export function AgeLine({ name, value }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const on = useApp(shared);
  const editor = useApp(s => s.db.editor);
  const data = useApp(s => s.data);
  const settings = useApp(s => s.settings);
  if (!on) return null;
  const state = ageOf(name, data, settings);
  if (state === "unknown") return null;
  if (state === "local") return <div className="age local">{t("prices.age.local")}</div>;
  const a = data.priceAge[name];
  const title = t("prices.age.at", { date: when(a.at, lang) }) + (a.by ? " " + t("prices.age.by", { who: a.by }) : "");
  return (
    <div className={"age " + state} title={title}>
      {state === "unchecked" ? t("prices.age.unchecked") : t("prices.age.updated", { ago: ago(a.at, lang) })}
      {state === "old" && <span className="agetag">{t("prices.age.old")}</span>}
      {editor && isStale(state) && value > 0 && (
        <button type="button" className="linkbtn" onClick={() => useApp.getState().setPrice(name, value)}>{t("prices.age.stillRight")}</button>
      )}
    </div>
  );
}

// The small "old" mark next to "14kk each" in a totals table, for a price that should not be trusted.
export function AgeTag({ name }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const on = useApp(shared);
  const data = useApp(s => s.data);
  const settings = useApp(s => s.settings);
  if (!on) return null;
  const state = ageOf(name, data, settings);
  if (!isStale(state)) return null;
  const title = state === "unchecked" ? t("prices.age.unchecked") : t("bill.oldPrice", { ago: ago(data.priceAge[name].at, lang) });
  return <span className="agetag" title={title}>{t("prices.age.old")}</span>;
}

// One line under a total when any of `names` (the prices it uses) should not be trusted, with a link to the Prices tab.
export function StaleNote({ names, style }) {
  const t = useT();
  const on = useApp(shared);
  const data = useApp(s => s.data);
  const settings = useApp(s => s.settings);
  if (!on) return null;
  const count = stalePrices(names, data, settings).length;
  if (!count) return null;
  return (
    <p className="stale-note" style={style}>
      {t("bill.oldPrices", { count })} <a href="#prices">{t("bill.checkPrices")}</a>
    </p>
  );
}

// Above the price grid: how many prices may be out of date, or, without the shared prices, how old the built-in ones are.
export function PricesAgeSummary({ names }) {
  const t = useT();
  const lang = useApp(s => s.lang);
  const db = useApp(s => s.db);
  const data = useApp(s => s.data);
  const settings = useApp(s => s.settings);
  if (!db.on || db.status === "error") {
    const d = Date.parse(PRICES_AS_OF);
    const date = Number.isFinite(d) ? new Date(d).toLocaleDateString(lang === "pt" ? "pt-PT" : "en-GB", { dateStyle: "long" }) : "";
    return <p className="stale-note">{date ? t("prices.age.builtIn", { date }) : t("prices.age.builtInNoDate")}</p>;
  }
  if (db.status !== "ok") return null;
  const count = stalePrices(names, data, settings).length;
  if (!count) return null;
  return (
    <p className="stale-note">
      {t("prices.age.summary", { count, days: data.freshness.oldDays })}
      {db.editor && " " + t("prices.age.summaryEditor")}
    </p>
  );
}
