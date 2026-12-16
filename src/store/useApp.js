// The one store for the whole page (zustand). Components read from it with useApp(s => s.something)
// and change it by calling the actions below.
import { create } from "zustand";
import { clone, initialData, defaultSettings, mergeSettings } from "./settings.js";
import { applyShared, toDbItem, GAYA_ROW } from "./shared.js";
import { DB_ON, authCall, dbGet, dbUpsert, dbIsEditor } from "../lib/supabase.js";

const KEY = "vz-calc-v1", SESSION_KEY = "vz-db-session", LANG_KEY = "vz-lang";
const read = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } };

const data0 = initialData();

// The language picked before, or the browser's language the first time.
function firstLanguage() {
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) {}
  if (saved === "en" || saved === "pt") return saved;
  return (navigator.language || "").toLowerCase().startsWith("pt") ? "pt" : "en";
}

export const useApp = create((set, get) => {
  // ----- small helpers
  const patchDb = p => set(s => ({ db: { ...s.db, ...p } }));
  // A message in the database strip, kept as a key from the i18n files so it follows the language.
  const note = (key, vars, bad) => patchDb({ note: { key, vars, bad: !!bad } });
  const shared = () => DB_ON && get().db.status === "ok";

  function setSession(j) {
    const old = get().db.session;
    const session = j ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (old && old.email) || "" } : null;
    try { if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
    patchDb(session ? { session } : { session: null, editor: false });
    return session;
  }
  // The current session, renewed first when it is about to run out.
  async function freshSession() {
    const s = get().db.session;
    if (!s || Date.now() < s.expires_at - 60000) return s;
    try { return setSession(await authCall("refresh_token", { refresh_token: s.refresh_token })); }
    catch (e) { return setSession(null); }
  }
  async function upsert(table, rows, key, keepExisting) {
    return dbUpsert(table, rows, key, await freshSession(), keepExisting);
  }
  // After a rule or recipe change: editors save it for everyone, others keep it in this browser.
  function shareConfig(which) {
    if (!shared()) return;
    if (!get().db.editor) { get().update(s => { s.localCfg = true; }); return; }
    const s = get().settings;
    const row = which === "rules" ? { key: "rules", value: { rules: s.rules, thr: s.thr } } : { key: "recipes", value: s.recipes };
    upsert("vz_settings", [row], "key")
      .then(() => note("db.note.savedAll"))
      .catch(e => { get().update(x => { x.localCfg = true; }); note("db.note.cfgFailed", { error: e.message }, true); });
  }

  return {
    data: data0,                                                        // items, materials, pet and passive data
    settings: mergeSettings(defaultSettings(data0), read(KEY), data0),  // everything the user can change
    db: { on: DB_ON, status: DB_ON ? "loading" : "off", empty: false, editor: false, session: DB_ON ? read(SESSION_KEY) : null, note: null },
    lang: firstLanguage(),

    setLang(lang) {
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
      set({ lang });
    },

    // ----- settings
    // Change settings by editing a copy: update(s => { s.sel.frm = 3; })
    update(fn) {
      set(state => { const next = clone(state.settings); fn(next); return { settings: next }; });
    },
    selectItem(name) {
      const it = get().data.byName[name];
      get().update(s => { s.sel.item = name; s.sel.frm = Math.min(s.sel.frm, it.mx); s.sel.to = it.mx; });
    },
    // Clicking the scroll already picked goes back to the recommended one.
    togglePick(level, scroll) {
      get().update(s => {
        const p = s.plans[s.sel.item] || (s.plans[s.sel.item] = { picks: {}, pity: {} });
        if (p.picks[level] === scroll) delete p.picks[level]; else p.picks[level] = scroll;
      });
    },
    setPity(level, n) {
      get().update(s => {
        const p = s.plans[s.sel.item] || (s.plans[s.sel.item] = { picks: {}, pity: {} });
        if (n >= 1) p.pity[level] = n; else delete p.pity[level];
      });
    },
    setPrice(name, value) {
      const isShared = shared(), editor = get().db.editor;
      get().update(s => {
        if (name === "Gaya") s.gaya = value; else s.prices[name] = value;
        if (isShared) { if (editor) delete s.over[name]; else s.over[name] = value; }
      });
      if (!isShared || !editor) return;
      upsert("vz_prices", [{ name: name === "Gaya" ? GAYA_ROW : name, price: value }], "name")
        .then(() => note("db.note.savedPrice", { name }))
        .catch(e => { get().update(s => { s.over[name] = value; }); note("db.note.priceFailed", { name, error: e.message }, true); });
    },
    setRule(key, value) {
      get().update(s => { if (key === "thr") s.thr = value; else s.rules[key] = value; });
      shareConfig("rules");
    },
    setRecipeQty(scroll, option, line, n) {
      get().update(s => { s.recipes.find(r => r.s === scroll).opts[option][line][1] = n; });
      shareConfig("recipes");
    },
    // Used by "Save and restore". Returns false when the object holds no settings.
    loadSettings(obj) {
      if (!obj || typeof obj !== "object" || !obj.prices) return false;
      const { data } = get();
      set({ settings: mergeSettings(defaultSettings(data), obj, data) });
      return true;
    },
    resetSettings() {
      set({ settings: defaultSettings(get().data) });
    },

    // ----- shared database
    async loadShared() {
      if (!DB_ON) return;
      patchDb({ status: "loading" });
      try {
        const session = await freshSession();
        const [prices, settings, items] = await Promise.all([
          dbGet("vz_prices?select=name,price", session),
          dbGet("vz_settings?select=key,value", session),
          dbGet("vz_items?select=name,sort,data&order=sort", session),
        ]);
        const editor = session ? await dbIsEditor(session) : false;
        const now = get();
        set({ ...applyShared(now.settings, now.data, prices, settings, items), db: { ...now.db, status: "ok", editor, empty: !items.length || !prices.length || !settings.length } });
      } catch (e) {
        patchDb({ status: "error" });
      }
    },
    async signIn(email, password) {
      if (!email || !password) { note("db.note.needCreds", null, true); return false; }
      try {
        setSession(await authCall("password", { email, password }));
        patchDb({ note: null });
        await get().loadShared();
        if (!get().db.editor) note("db.note.notEditor", null, true);
        return true;
      } catch (e) {
        note("db.note.signInFailed", { error: e.message }, true);
        return false;
      }
    },
    signOut() { setSession(null); note("db.note.signedOut"); },
    refreshShared() { patchDb({ note: null }); return get().loadShared(); },
    discardLocal() {
      get().update(s => { s.over = {}; s.localCfg = false; });
      patchDb({ note: null });
      return get().loadShared();
    },
    // First-time fill: copies what this page currently shows into the database. Rows already there are kept.
    async seedShared() {
      if (get().db.seeding) return;
      patchDb({ seeding: true, note: { key: "db.note.copying", bad: false } });
      try {
        const { settings: s, data } = get();
        const prices = [{ name: GAYA_ROW, price: +s.gaya || 0 }].concat(data.allm.map(n => ({ name: n, price: +s.prices[n] || 0 })));
        await upsert("vz_prices", prices, "name", true);
        await upsert("vz_settings", [{ key: "rules", value: { rules: s.rules, thr: s.thr } }, { key: "recipes", value: s.recipes }, { key: "extra", value: data.extra }], "key", true);
        await upsert("vz_items", data.items.map((it, i) => ({ name: it.n, sort: i * 10, data: toDbItem(it, data.allm) })), "name", true);
        get().update(x => { x.over = {}; x.localCfg = false; });
        patchDb({ seeding: false });
        await get().loadShared();
        note("db.note.filled", { items: get().data.items.length, prices: get().data.allm.length + 1 });
      } catch (e) {
        patchDb({ seeding: false });
        note("db.note.fillFailed", { error: e.message }, true);
      }
    },
  };
});

// Keep the settings in this browser, so they are still there next time.
useApp.subscribe((state, before) => {
  if (state.settings === before.settings) return;
  try { localStorage.setItem(KEY, JSON.stringify(state.settings)); } catch (e) {}
});
