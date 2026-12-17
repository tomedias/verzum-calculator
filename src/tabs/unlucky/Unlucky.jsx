import { useMemo, useState } from "react";
import { useApp } from "../../store/useApp.js";
import { computeChain, evoChain, bonusOf } from "../../lib/logic.js";
import { buildSteps, analyse, simulate, compareCost, cleanEntry } from "../../lib/unlucky.js";
import { readSaves, writeSaves } from "../../lib/luckSaves.js";
import ItemPicker from "../calculator/ItemPicker.jsx";
import SelectedItem from "../calculator/SelectedItem.jsx";
import FailsTable from "./FailsTable.jsx";
import LuckVerdict from "./LuckVerdict.jsx";
import SavedTries from "./SavedTries.jsx";
import { useT, Rich } from "../../i18n/index.jsx";

const NONE = {};

// The Bad luck tab: the player types how many times each step failed, and with which scrolls, and sees how
// unlucky that was. What is typed lives here only, so it is gone when the tab closes; "Save this try" keeps it.
export default function Unlucky() {
  const t = useT();
  const s = useApp(st => st.settings);
  const data = useApp(st => st.data);
  const item = data.byName[s.sel.item];
  const chain = useMemo(() => evoChain(item, data.byName), [item, data.byName]);

  // The same upgrade as the Calculator, with the shared "fails until guaranteed" numbers only.
  const result = useMemo(() => {
    const planFor = it => ({ picks: (s.plans[it.n] && s.plans[it.n].picks) || NONE, pity: data.pity[it.n] || NONE });
    return computeChain(chain, data.allm, { prices: s.prices, gaya: s.gaya, recipes: s.recipes, rules: s.rules, thr: s.thr, own: s.own, bonus: bonusOf(s.boost) }, s.sel, planFor);
  }, [chain, data.allm, data.pity, s.prices, s.gaya, s.recipes, s.rules, s.thr, s.own, s.sel, s.plans, s.boost]);
  const segs = useMemo(() => buildSteps(result, s.rules), [result, s.rules]);

  // typed: { open item: { item in its chain: { level: { f: [fails per scroll], won } } } }
  const [typed, setTyped] = useState(NONE);
  const [dirty, setDirty] = useState(false);
  const [opened, setOpened] = useState(null);   // the saved try last opened, for its "Saved on…" line
  const input = typed[item.n] || NONE;
  const [saves, setSaves] = useState(() => readSaves());
  const onStore = list => { if (!writeSaves(list)) return false; setSaves(list); return true; };

  const mine = useMemo(() => analyse(segs, input), [segs, input]);
  // Impossible numbers (in red) mean there is nothing to work out until they are fixed.
  const blocked = mine.impossible > 0;
  const sim = useMemo(() => (result.noRange || blocked ? null : simulate(segs, mine)), [result.noRange, blocked, segs, mine]);
  const cmp = useMemo(() => (sim ? compareCost(sim.costs, mine.paid) : null), [sim, mine.paid]);

  const change = (name, j, fn) => {
    setTyped(prev => {
      const all = prev[item.n] || NONE, per = all[name] || NONE, e = cleanEntry(per[j]);
      fn(e);
      const entry = e.won >= 0 ? { f: e.f, won: e.won } : { f: e.f };
      return { ...prev, [item.n]: { ...all, [name]: { ...per, [j]: entry } } };
    });
    setDirty(true);
  };
  const onFail = (name, j, k, text) => {
    const v = Math.floor(Number(String(text).trim() || 0));
    if (!Number.isFinite(v)) return;
    change(name, j, e => { e.f[k] = Math.max(0, v); });
  };
  const onWon = (name, j, k, current, wasSet) => change(name, j, e => { e.won = wasSet && current === k ? -1 : k; });
  const clear = () => { setTyped(prev => ({ ...prev, [item.n]: NONE })); setDirty(false); setOpened(null); };

  const openSave = sv => {
    useApp.getState().update(x => { x.sel.item = sv.item; x.sel.frm = sv.sel.frm; x.sel.to = sv.sel.to; x.sel.evo = sv.sel.evo; });
    setTyped(prev => ({ ...prev, [sv.item]: sv.fails }));
    setOpened(sv);
    setDirty(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const anyTyped = mine.fails > 0 || Object.values(input).some(per => Object.values(per).some(e => e && (e.won >= 0 || (e.f || []).some(v => v > 0))));

  return (
    <div className="calc">
      <ItemPicker />
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 16, minWidth: 0 }}>
        <SelectedItem item={item} chain={chain} result={result} noRange={result.noRange} />

        <section className="card" aria-label={t("luck.yourFails")}>
          <h2>{t("luck.title")}</h2>
          <p className="pad mute" style={{ paddingTop: 4, paddingBottom: 8, margin: 0, maxWidth: "95ch" }}><Rich text={t("luck.help")} /></p>
          {dirty && anyTyped && <p className="pad luck-unsaved" style={{ paddingTop: 0, margin: 0 }}>{t("luck.notSaved")}</p>}
          {result.noRange
            ? <p className="pad status bad">{t("luck.noRange")}</p>
            : <div className="scrollx"><FailsTable segs={segs} mine={mine} sim={sim} blocked={blocked} onFail={onFail} onWon={onWon} /></div>}
        </section>

        {!result.noRange && blocked && (
          <section className="card pad" aria-label={t("luck.verdict")} id="luck-verdict">
            <p className="status bad" style={{ margin: 0 }}>{t("luck.blocked")}</p>
          </section>
        )}
        {!result.noRange && sim && (
          <LuckVerdict item={item} chain={chain} result={result} segs={segs} mine={mine} sim={sim} cmp={cmp}
            anyTyped={anyTyped} input={input} opened={opened && opened.item === item.n ? opened : null}
            saves={saves} onStore={onStore} onClear={clear} onSaved={sv => { setOpened(sv); setDirty(false); }} />
        )}

        <SavedTries saves={saves} onStore={onStore} onOpen={openSave} />
      </div>
    </div>
  );
}
