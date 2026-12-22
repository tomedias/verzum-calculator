// The wiki's item tooltip: which wiki item number (vnum) a name has, fetching the tooltip, cleaning its lines and
// placing the box. No React. The tooltip comes from the Verzum wiki through the "wiki-tip" Supabase Edge Function
// (supabase/functions/wiki-tip), because the wiki does not let other sites call it directly.
import { DB } from "../config.js";
import { safeAddress } from "./site.js";

// The wiki item number for a name, or 0 when there is none.
// Equipment: its "id" (the +0 item) plus the upgrade level, as on the wiki (Copper earrings 17020, +5 is 17025).
// Anything else: the number in `vnums` (the database's wiki numbers by name). `byName` is the page's items by name.
export function vnumFor(name, level, byName, vnums) {
  const it = byName && byName[name];
  if (it && +it.id > 0) return +it.id + Math.max(0, Math.min(+level || 0, it.mx || 0));
  return vnums[name] || lowerOf(vnums)[String(name).toLowerCase()] || 0;
}
// the data spells some names in two ways ("Blessing Scroll" and "Blessing scroll")
const lowered = new WeakMap();   // worked out once per set of numbers: every icon asks
function lowerOf(vnums) {
  if (!lowered.has(vnums)) lowered.set(vnums, Object.fromEntries(Object.entries(vnums).map(([k, v]) => [k.toLowerCase(), v])));
  return lowered.get(vnums);
}

export const tipUrl = (vnum, lang) =>
  DB.url ? DB.url.replace(/\/$/, "") + "/functions/v1/wiki-tip?vnum=" + encodeURIComponent(vnum) + "&lang=" + (lang === "pt" ? "pt" : "en") : "";

// One fetch per number, language and pictures address; a failed one is forgotten so the next hover tries again.
// images: where the wiki's pictures are; one from anywhere else is not shown.
const cache = new Map();
export function fetchTip(vnum, lang, images, get = url => fetch(url).then(r => (r.ok ? r.json() : null))) {
  const key = vnum + ":" + lang + ":" + (images || "");
  if (cache.has(key)) return cache.get(key);
  const url = tipUrl(vnum, lang);
  const p = (url ? get(url) : Promise.resolve(null))
    .then(j => (j && j.ok && j.tip ? { name: String(j.tip.name || ""), lines: cleanLines(j.tip.lines, j.iconTpl, images), icon: safeImg(j.icon, images) } : null))
    .catch(() => null);
  cache.set(key, p);
  p.then(v => { if (!v) cache.delete(key); });
  return p;
}
export const clearTipCache = () => cache.clear();

const color = c => { const m = /^#?([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(String(c || "")); return m ? "#" + m[1] : ""; };
const safeImg = (u, images) => (images && typeof u === "string" && u.startsWith(images) ? safeAddress(u) : "");

// The wiki's lines, kept to what the box draws: { text, color, title, gap, bar, runs: [{ text, color } | { img }] }.
// Lines with nothing to show are dropped. iconTpl ("https://images.verzum.to/item/{vnum}.png") gives small icons in runs,
// kept only when their address starts with `images`.
export function cleanLines(lines, iconTpl, images) {
  if (!Array.isArray(lines)) return [];
  const out = [];
  lines.forEach((d, i) => {
    if (!d || typeof d !== "object") return;
    if (d.kind === "bar") { out.push({ bar: true }); return; }
    const line = { text: typeof d.text === "string" ? d.text : "", color: color(d.color), title: i === 0 || d.kind === "title", gap: !!d.gap };
    if (Array.isArray(d.runs) && d.runs.length) {
      line.runs = [];
      for (const r of d.runs) {
        if (r && r.text !== undefined) line.runs.push({ text: String(r.text), color: color(r.color) });
        else if (r && r.icon && /^\d+$/.test(String(r.icon))) {
          const img = safeImg(String(iconTpl || "").replace("{vnum}", r.icon), images);
          if (img) line.runs.push({ img });
        }
      }
      if (!line.runs.length) return;
    } else if (!line.text) return;
    out.push(line);
  });
  return out;
}

// Where the box goes, as the wiki does it: 16 px below and right of the mouse; when it would leave the window,
// to the left of / above the mouse; never closer than 8 px to an edge. With no mouse (keyboard focus), under the
// element instead, or above it when there is no room below.
// at: { x, y } mouse, or null; anchor: the element's rectangle; box: { width, height }; view: { width, height }.
export function placeTip(at, anchor, box, view) {
  const m = 8;
  let left, top;
  if (at) {
    left = at.x + 16; top = at.y + 16;
    if (left + box.width > view.width - m) left = at.x - 16 - box.width;
    if (top + box.height > view.height - m) top = at.y - 16 - box.height;
  } else {
    left = anchor.left; top = anchor.bottom + 8;
    if (top + box.height > view.height - m) top = anchor.top - 8 - box.height;
    if (left + box.width > view.width - m) left = view.width - m - box.width;
  }
  left = Math.max(m, Math.min(left, view.width - m - box.width));
  top = Math.max(m, Math.min(top, view.height - m - box.height));
  return { left: Math.round(left), top: Math.round(top) };
}
