// The one store for the whole page (zustand). Components read from it with useApp(s => s.something)
// and change it by calling the actions below.
import { create } from "zustand";
import { clone, initialData, defaultSettings, mergeSettings } from "./settings.js";
import { applyShared, toDbItem, GAYA_ROW } from "./shared.js";
import { DB_ON, authCall, dbGet, dbGetAll, dbUpsert, dbDelete, dbIsEditor, dbIsAdmin } from "../lib/supabase.js";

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
  // Changes reach the database only for an editor who has switched admin mode on (top right).
  // Otherwise every change stays in this browser.
  const live = () => shared() && get().db.editor && get().db.adminMode;

  function setSession(j) {
    const old = get().db.session;
    const session = j ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (old && old.email) || "" } : null;
    try { if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
    patchDb(session ? { session } : { session: null, editor: false, admin: false, adminMode: false });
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
  // After a rule or recipe change: in admin mode it is saved for everyone, otherwise it stays in this browser.
  function shareConfig(which) {
    if (!shared()) return;
    if (!live()) { get().update(s => { s.localCfg = true; }); return; }
    const s = get().settings;
    const row = which === "rules" ? { key: "rules", value: { rules: s.rules, thr: s.thr } } : { key: "recipes", value: s.recipes };
    upsert("vz_settings", [row], "key")
      .then(() => note("db.note.savedAll"))
      .catch(e => { get().update(x => { x.localCfg = true; }); note("db.note.cfgFailed", { error: e.message }, true); });
  }

  return {
    data: data0,                                                        // items, materials, pet and passive data
    settings: mergeSettings(defaultSettings(data0), read(KEY), data0),  // everything the user can change
    // adminMode always starts off: it has to be switched on again after every reload.
    db: { on: DB_ON, status: DB_ON ? "loading" : "off", empty: false, editor: false, admin: false, adminMode: false, session: DB_ON ? read(SESSION_KEY) : null, note: null },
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
        const p = s.plans[s.sel.item] || (s.plans[s.sel.item] = { picks: {} });
        if (p.picks[level] === scroll) delete p.picks[level]; else p.picks[level] = scroll;
      });
    },
    // An admin in admin mode changed a "fails until guaranteed" number: it is saved for everyone. 0 removes the number.
    // Everyone else's numbers are temporary and never reach the store (see Calculator.jsx).
    savePity(item, level, n) {
      if (!live() || !get().db.admin) return;
      const before = (get().data.pity[item] || {})[level];
      if (n >= 1 ? before === n : before === undefined) return;
      const show = value => set(s => {
        const forItem = { ...s.data.pity[item] };
        if (value === undefined) delete forItem[level]; else forItem[level] = value;
        return { data: { ...s.data, pity: { ...s.data.pity, [item]: forItem } } };
      });
      show(n >= 1 ? n : undefined);
      const vars = { item, from: level, to: level + 1 };
      freshSession()
        .then(session => n >= 1
          ? dbUpsert("vz_pity", [{ item, level, fails: n }], "item,level", session)
          : dbDelete("vz_pity?item=eq." + encodeURIComponent(item) + "&level=eq." + level, session).then(rows => { if (!rows.length) throw new Error("nothing was removed"); }))
        .then(() => note(n >= 1 ? "db.note.savedPity" : "db.note.removedPity", vars))
        .catch(e => { show(before); note("db.note.pityFailed", { ...vars, error: e.message }, true); });
    },
    setPrice(name, value) {
      const isShared = shared(), writes = live();
      get().update(s => {
        if (name === "Gaya") s.gaya = value; else s.prices[name] = value;
        if (isShared) { if (writes) delete s.over[name]; else s.over[name] = value; }
      });
      if (!writes) return;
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
    // The switch at the top right. Only editors can turn it on; signing out or losing editor rights turns it off.
    setAdminMode(on) {
      const adminMode = !!on && shared() && get().db.editor;
      if (adminMode === get().db.adminMode) return;
      patchDb({ adminMode, note: { key: adminMode ? "db.note.adminOn" : "db.note.adminOff", bad: false } });
    },
    async loadShared() {
      if (!DB_ON) return;
      patchDb({ status: "loading" });
      try {
        const session = await freshSession();
        const [prices, settings, items, pity] = await Promise.all([
          dbGet("vz_prices?select=name,price", session),
          dbGet("vz_settings?select=key,value", session),
          dbGet("vz_items?select=name,sort,data&order=sort", session),
          // this table only exists once supabase-admin-pity.sql has been run: until then there are simply no numbers
          dbGetAll("vz_pity?select=item,level,fails&order=item,level", session).catch(() => []),
        ]);
        const editor = session ? await dbIsEditor(session) : false;
        const admin = editor ? await dbIsAdmin(session) : false;
        const now = get();
        set({ ...applyShared(now.settings, now.data, prices, settings, items, pity), db: { ...now.db, status: "ok", editor, admin, adminMode: editor && now.db.adminMode, empty: !items.length || !prices.length || !settings.length } });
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
      if (get().db.seeding || !live()) return;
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
