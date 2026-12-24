// The one store for the whole page (zustand). Components read from it with useApp(s => s.something)
// and change it by calling the actions below.
import { create } from "zustand";
import { clone, defaultSettings, mergeSettings, switchChar, addChar, renameChar, removeChar } from "./settings.js";
import { baseData, missingRows } from "./rows.js";
import { languagesOf } from "../lib/site.js";
import { applyShared, makePublished, GAYA_ROW } from "./shared.js";
import { readCopy, writeCopy } from "../lib/copy.js";
import { DB_ON, authCall, dbGet, dbGetAll, dbUpsert, dbDelete, dbRpc, dbIsEditor, dbIsAdmin } from "../lib/supabase.js";

const KEY = "vz-calc-v1", SESSION_KEY = "vz-db-session", LANG_KEY = "vz-lang";
const read = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } };

const LANGS = ["en", "pt"];   // the languages the code has texts for (see i18n/)

// The language picked before, or the browser's language the first time. Which ones the site offers is only known once
// there is data: see adopt.
function firstLanguage() {
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) {}
  if (LANGS.includes(saved)) return saved;
  return (navigator.language || "").toLowerCase().startsWith("pt") ? "pt" : "en";
}

// The language the visitor wants. The page may be in another one while the site does not offer it.
let wanted = firstLanguage();

// While the page shows the copy and the visitor has changed nothing: { saved, settings }, the saved settings as they
// were read and what was built from them. An old copy can lack an item the visitor chose, so what was built is not
// saved, and is built again from `saved` once the database answers.
let fromCopy = null;

export const useApp = create((set, get) => {
  // ----- small helpers
  const patchDb = p => set(s => ({ db: { ...s.db, ...p } }));
  // A message for the user, kept as a key from the i18n files so it follows the language. `where` says where it
  // is shown: "acct" next to the sign-in at the top right, "prices" on the Prices tab.
  const note = (key, vars, bad, where) => patchDb({ note: { key, vars, bad: !!bad, where } });
  const shared = () => DB_ON && get().db.status === "ok";
  // Every change stays in this browser. Only prices can be sent to the database, by an editor (Prices tab).
  const canSave = () => shared() && get().db.editor;

  function setSession(j) {
    const old = get().db.session;
    const session = j ? { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, email: (j.user && j.user.email) || (old && old.email) || "" } : null;
    try { if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session)); else localStorage.removeItem(SESSION_KEY); } catch (e) {}
    patchDb(session ? { session } : { session: null, editor: false, admin: false });
    return session;
  }
  // The current session, renewed first when it is about to run out.
  async function freshSession() {
    const s = get().db.session;
    if (!s || Date.now() < s.expires_at - 60000) return s;
    try { return setSession(await authCall("refresh_token", { refresh_token: s.refresh_token })); }
    catch (e) { return setSession(null); }
  }
  async function upsert(table, rows, key) {
    return dbUpsert(table, rows, key, await freshSession());
  }
  // Shows the rows when they are good enough. Returns what is missing: an empty list when they are on the page, and
  // "data" for rows that are all there but broken inside. source: "copy" or "database".
  function tryAdopt(source, rows, stamps) {
    try {
      const missing = missingRows(rows);
      if (missing.length) console.error("The rows from the " + source + " cannot be used. Missing or malformed: " + missing.join(", "));
      else get().adopt(rows, stamps, source === "copy");
      return missing;
    } catch (e) {
      console.error("The rows from the " + source + " cannot be used:", e);
      return ["data"];
    }
  }
  // The copy being read by start(), which never rejects. A failed load waits for it before giving up.
  let copyRead = Promise.resolve();
  async function readTheCopy() {
    const copy = await readCopy();
    // the database may have answered first, and its rows are newer
    if (!copy || copy.v !== 1 || get().boot !== "starting") return;
    const { prices, settings, items, pity } = copy;
    if (!tryAdopt("copy", { prices, settings, items, pity }).length) patchDb({ dataAt: copy.at });
  }
  // A load that gave nothing usable: a page with data stays as it is, one without says why.
  async function loadFailed(boot, missing) {
    await copyRead;
    set(s => ({ ...(s.boot === "ready" ? {} : { boot, missing }), db: { ...s.db, status: "error" } }));
  }

  return {
    // "starting", "ready" (there is data to show), "unreachable" (no database and no copy) or "notSetUp" (the database
    // lacks what `missing` lists). Until it is "ready", data and settings are null and only StartScreen is shown.
    boot: "starting",
    missing: [],
    rows: null,        // the database rows on screen, as last loaded or read from the copy
    data: null,        // items, materials, pet and passive data
    published: null,   // what the database holds, as the Admin tab edits it (see makePublished); null until there is data
    settings: null,    // everything the user can change
    // dataAt: when the data on screen was read from the database (the copy's time when it came from there)
    // noPity: the last good load could not read the guarantee numbers
    // noPriceDates: the last good load got the prices without when, or by whom, they were saved
    db: { on: DB_ON, status: DB_ON ? "loading" : "off", dataAt: null, noPity: false, noPriceDates: false, editor: false, admin: false, saving: false, session: DB_ON ? read(SESSION_KEY) : null, note: null },
    lang: wanted,
    // the last 30 days of shared price changes (vz_price_history), fetched when a tab with prices first opens.
    // status: "idle" (not asked yet), "loading", "ok" or "error" (no table yet or no connection: no trend lines)
    history: { status: "idle", rows: [] },

    setLang(lang) {
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
      wanted = lang;
      set({ lang });
    },

    // ----- starting
    // Puts database rows on the page. The user's settings are the ones in use, or on the first call the saved ones
    // (and again on the next call, when the first was the copy's and nothing was changed since: see fromCopy).
    // Throws, changing nothing, when the rows are broken inside. stamps: see applyShared.
    adopt(rows, stamps = [], isCopy = false) {
      const now = get(), base = baseData(rows);
      const first = now.boot !== "ready", untouched = !first && !!fromCopy && fromCopy.settings === now.settings;
      const saved = first ? read(KEY) : untouched ? fromCopy.saved : null;
      const mine = first || untouched ? mergeSettings(defaultSettings(base), saved, base) : now.settings;
      const { settings, data } = applyShared(mine, base, rows.prices, rows.settings, rows.items, rows.pity, stamps);
      const published = makePublished(rows.settings, rows.items, rows.pity, data);
      const offered = languagesOf(data.site, LANGS), lang = offered.includes(wanted) ? wanted : offered[0];
      fromCopy = isCopy ? { saved, settings } : null;   // before set: saving the settings looks at it
      set({ settings, data, rows, published, boot: "ready", missing: [], lang });
    },
    // Called when the page opens, and by "Try again" on the start screen. The copy and the database are asked at the
    // same time: whichever answers first shows the page, and the database's answer always wins.
    async start() {
      if (!DB_ON) { set({ boot: "notSetUp", missing: ["database"] }); return; }
      if (get().boot !== "ready") set({ boot: "starting", missing: [] });
      copyRead = readTheCopy().catch(() => {});   // a failed load waits for it, so it must never reject
      await Promise.all([copyRead, get().loadShared()]);
    },

    // ----- settings
    // Change settings by editing a copy: update(s => { s.sel.frm = 3; })
    update(fn) {
      set(state => { const next = clone(state.settings); fn(next); return { settings: next }; });
    },
    selectItem(name) {
      const it = get().data.byName[name];
      get().update(s => { s.sel.item = name; s.sel.frm = Math.min(s.sel.frm, it.mx); s.sel.to = it.mx; s.sel.evo = 0; });
    },
    // Clicking the scroll already picked goes back to the recommended one.
    // name: the item the pick is for (an item the open one evolves into); the open item when left out.
    togglePick(level, scroll, name) {
      get().update(s => {
        const key = name || s.sel.item;
        const p = s.plans[key] || (s.plans[key] = { picks: {} });
        if (p.picks[level] === scroll) delete p.picks[level]; else p.picks[level] = scroll;
      });
    },
    setPrice(name, value) {
      get().update(s => {
        if (name === "Gaya") s.gaya = value; else s.prices[name] = value;
        s.over[name] = value;   // also while the database is away: the copy's price must not replace it on a reload
      });
    },
    setRule(key, value) {
      get().update(s => {
        if (key === "thr") s.thr = value; else s.rules[key] = value;
        s.localCfg = true;   // kept in this browser only, so the database's rules no longer replace it
      });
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
    // ----- characters: each keeps its own "what you have" (see store/settings.js)
    switchChar(i) { get().update(s => { switchChar(s, i); }); },
    // opts: { name, copy }; copy starts it with what the character in use has
    addChar(opts) { get().update(s => { addChar(s, get().data, opts); }); },
    renameChar(i, name) { get().update(s => { renameChar(s, i, name); }); },
    removeChar(i) { get().update(s => { removeChar(s, i); }); },

    // ----- shared database
    // "Save prices to database" on the Prices tab: an editor sends the prices changed in this browser to the
    // database, so everyone gets them. Prices are the only thing saved: rules and guarantee numbers always stay
    // in this browser, and recipes cannot be changed on the page at all.
    async savePrices() {
      if (!canSave() || get().db.saving) return;
      const sent = { ...get().settings.over };
      const names = Object.keys(sent);
      if (!names.length) return;
      patchDb({ saving: true, note: { key: "db.note.saving", bad: false, where: "prices" } });
      try {
        await upsert("vz_prices", names.map(n => ({ name: n === "Gaya" ? GAYA_ROW : n, price: sent[n] })), "name");
        // a price changed again while saving stays a local change
        get().update(x => { for (const n of names) if (x.over[n] === sent[n]) delete x.over[n]; });
        patchDb({ saving: false });
        await get().loadShared();
        get().loadHistory(true);
        note("db.note.savedPrices", { count: names.length }, false, "prices");
      } catch (e) {
        patchDb({ saving: false });
        note("db.note.saveFailed", { error: e.message }, true, "prices");
      }
    },
    // The signed-in session, renewed first when it is about to run out (for the Admin tab's saves).
    getSession() { return freshSession(); },
    async loadShared() {
      if (!DB_ON) return;
      patchDb({ status: "loading" });
      let rows, stamps, editor, admin, noPity = false, noPriceDates = false;
      try {
        const session = await freshSession();
        const [prices, settings, items, pity] = await Promise.all([
          // when each price was saved: by_editor only exists once supabase-price-freshness.sql has been run, and
          // a column the database does not have fails the whole request, so ask again with less
          dbGet("vz_prices?select=name,price,updated_at,by_editor", session)
            .catch(() => {
              noPriceDates = true;
              return dbGet("vz_prices?select=name,price,updated_at", session).catch(() => dbGet("vz_prices?select=name,price", session));
            }),
          dbGet("vz_settings?select=key,value", session),
          dbGet("vz_items?select=name,sort,data&order=sort", session),
          // this table only exists once supabase-admin-pity.sql has been run: until then there are simply no numbers
          dbGetAll("vz_pity?select=item,level,fails&order=item,level", session).catch(() => { noPity = true; return []; }),
        ]);
        rows = { prices, settings, items, pity };
        editor = session ? await dbIsEditor(session) : false;
        admin = editor ? await dbIsAdmin(session) : false;
        // who saved each price: editors only, and only once supabase-price-freshness.sql has been run
        stamps = editor ? await dbRpc("vz_price_stamps", session).catch(() => []) : [];
      } catch (e) {
        return loadFailed("unreachable", []);
      }
      const missing = tryAdopt("database", rows, Array.isArray(stamps) ? stamps : []);
      if (missing.length) return loadFailed("notSetUp", missing);
      const at = new Date().toISOString();
      patchDb({ status: "ok", dataAt: at, noPity, noPriceDates, editor, admin });
      // for the next visit; the page does not wait for it. When this load lacked a part, an earlier copy is the better one.
      if (!noPity && !noPriceDates) writeCopy({ v: 1, at, ...rows });
    },
    // The price history, once per visit (or again with force, after a save). Never part of loadShared, so the
    // rest of the page does not wait for it.
    async loadHistory(force) {
      if (!shared()) return;
      const h = get().history;
      if (h.status === "loading" || (!force && h.status !== "idle")) return;
      set({ history: { ...h, status: "loading" } });
      try {
        const rows = await dbGetAll("vz_price_history?select=id,name,price,old_price,changed_at,changed_by_name&order=changed_at,id", await freshSession());
        set({ history: { status: "ok", rows } });
      } catch (e) {
        set({ history: { status: "error", rows: [] } });
      }
    },
    // Admins only: removes one record from the price history (a mistaken price). Returns true when it was removed.
    async removeHistory(id) {
      if (!shared() || !get().db.admin) return false;
      try {
        const gone = await dbDelete("vz_price_history?id=eq." + encodeURIComponent(id) + "&select=id", await freshSession());
        if (!gone.length) return false;
        set(s => ({ history: { ...s.history, rows: s.history.rows.filter(r => r.id !== id) } }));
        return true;
      } catch (e) {
        return false;
      }
    },
    async signIn(email, password) {
      if (!email || !password) { note("db.note.needCreds", null, true, "acct"); return false; }
      try {
        setSession(await authCall("password", { email, password }));
        patchDb({ note: null });
        await get().loadShared();
        if (!get().db.editor) note("db.note.notEditor", null, true, "acct");
        return true;
      } catch (e) {
        note("db.note.signInFailed", { error: e.message }, true, "acct");
        return false;
      }
    },
    signOut() { setSession(null); patchDb({ note: null }); },
    refreshShared() { patchDb({ note: null }); return get().loadShared(); },
    // "Reset prices" on the Prices tab: drops the prices changed in this browser and shows the shared ones again.
    resetPrices() {
      get().update(s => { s.over = {}; });
      patchDb({ note: null });
      return get().loadShared();
    },
  };
});

// Another tab of this page saved its settings: take them over. Each tab holds the settings and saves them whole, so
// without this the tab that saves last would undo the other's work (a character added there would be gone).
let fromOtherTab = false;
if (typeof window !== "undefined") window.addEventListener("storage", e => {
  if (e.key !== KEY || !e.newValue) return;
  const { data, boot } = useApp.getState();
  if (boot !== "ready") return;
  let saved;
  try { saved = JSON.parse(e.newValue); } catch (err) { return; }
  fromOtherTab = true;
  try { useApp.setState({ settings: mergeSettings(defaultSettings(data), saved, data) }); } finally { fromOtherTab = false; }
});

// Keep the settings in this browser, so they are still there next time.
useApp.subscribe((state, before) => {
  if (!state.settings || state.settings === before.settings) return;
  if (fromOtherTab) return;   // they are what the browser already holds
  if (fromCopy && state.settings === fromCopy.settings) return;   // built from the copy, not changed by the visitor
  try { localStorage.setItem(KEY, JSON.stringify(state.settings)); } catch (e) {}
});
