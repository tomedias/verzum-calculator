// The server file: one JSON file holding a whole server's database rows ({ prices, settings, items, pity }).
// scripts/fetch-server.ps1 writes the same format.
const FORMAT = "metin2-calculator-server";
const V = 1;
const LISTS = ["prices", "settings", "items", "pity"];

export function toServerFile(rows, siteName, now = new Date()) {
  const { prices, settings, items, pity } = rows;
  return { format: FORMAT, v: V, site: siteName, exportedAt: now.toISOString(), prices, settings, items, pity };
}

// The file's rows, or null when `obj` is not a server file this code can read.
export function fromServerFile(obj) {
  if (!obj || obj.format !== FORMAT || obj.v !== V || !LISTS.every(k => Array.isArray(obj[k]))) return null;
  const { prices, settings, items, pity } = obj;
  return { prices, settings, items, pity };
}

export function serverFileName(siteName, now) {
  const slug = siteName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `${slug}-server-${now.toISOString().slice(0, 10)}.json`;
}

// What "Download this server" saves: { name, text }.
export function serverDownload(rows, siteName, now = new Date()) {
  return { name: serverFileName(siteName, now), text: JSON.stringify(toServerFile(rows, siteName, now)) };
}
