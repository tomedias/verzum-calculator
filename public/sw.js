// Service worker for the installed app (registered only in the published build, see src/main.jsx).
// The page itself: network first, so every push to main shows up at once; the cached copy is only an offline fallback.
// Built files in assets/ (their names change with each build) and Google Fonts: cache first.
// The pictures in the database's public storage (on a .supabase.co host): cache first too, so they show offline.
// The rest of Supabase and every other address are left alone, so prices and sign-in are always live.
const PAGES = "vz-pages-v1";
const FILES = "vz-files-v1";
const MAX_FILES = 80;   // old builds' files are dropped, oldest first, past this many

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== PAGES && name !== FILES) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const picture = url.hostname.endsWith(".supabase.co") && url.pathname.startsWith("/storage/v1/object/public/");
  if (sameOrigin && req.mode === "navigate") e.respondWith(networkFirst(req));
  else if ((sameOrigin && url.pathname.includes("/assets/")) || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com" || picture)
    e.respondWith(cacheFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(PAGES);
  try {
    // no-cache: always check with the server, so a browser's stored copy (GitHub Pages lets it keep one for ten
    // minutes) cannot hold back a new build
    const res = await fetch(req.url, { cache: "no-cache", credentials: "same-origin" });
    if (res.ok) await cache.put(scopeUrl(req), res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(scopeUrl(req));
    if (hit) return hit;
    throw err;
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(FILES);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    await cache.put(req, res.clone());
    const keys = await cache.keys();
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await cache.delete(old);
  }
  return res;
}

// The app is one page (tabs are #hash links), so every page request is stored as the scope's start page.
function scopeUrl(req) {
  const u = new URL(req.url);
  u.hash = "";
  u.search = "";
  if (u.pathname.endsWith("/index.html")) u.pathname = u.pathname.slice(0, -"index.html".length);
  return u.href;
}
