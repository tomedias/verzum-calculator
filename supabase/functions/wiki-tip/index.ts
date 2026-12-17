// Supabase Edge Function "wiki-tip": passes on the Verzum wiki's item tooltip, so the calculator can show it.
// The wiki's API does not allow calls from other sites, so the page cannot ask it directly.
//
// GET /functions/v1/wiki-tip?vnum=17225&lang=en   ->   { ok, tip: { name, lines }, icon, iconTpl }
//
// Public and read-only: it only ever calls the one wiki address below, with a number and a language it has
// checked, and only passes on the parts of the answer the tooltip needs. Deployed with "verify JWT" off.

const WIKI = "https://wiki.verzum.to/api/wiki/tip/";
const LANGS = new Set(["en", "pt"]);
const DAY = 86400;
const cache = new Map<string, { at: number; body: string }>();   // kept while this copy of the function runs

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
const reply = (body: string, status: number, maxAge: number) =>
  new Response(body, { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${maxAge}` } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET") return reply('{"ok":false}', 405, 0);

  const url = new URL(req.url);
  const vnum = url.searchParams.get("vnum") || "";
  const lang = url.searchParams.get("lang") || "en";
  if (!/^\d{1,7}$/.test(vnum) || !LANGS.has(lang)) return reply('{"ok":false}', 400, 0);

  const key = vnum + ":" + lang;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < DAY * 1000) return reply(hit.body, 200, DAY);

  try {
    const r = await fetch(WIKI + vnum + "?lang=" + lang, { headers: { Accept: "application/json", "X-Requested-With": "verzum" } });
    if (!r.ok) return reply('{"ok":false}', 502, 60);
    const j = await r.json();
    if (!j || !j.ok || !j.tip) return reply('{"ok":false}', 404, 3600);
    const body = JSON.stringify({
      ok: true,
      tip: { vnum: j.tip.vnum, name: j.tip.name, lines: Array.isArray(j.tip.lines) ? j.tip.lines : [] },
      icon: typeof j.icon === "string" ? j.icon : "",
      iconTpl: typeof j.iconTpl === "string" ? j.iconTpl : "",
    });
    if (cache.size > 5000) cache.clear();
    cache.set(key, { at: Date.now(), body });
    return reply(body, 200, DAY);
  } catch (_e) {
    return reply('{"ok":false}', 502, 60);
  }
});
