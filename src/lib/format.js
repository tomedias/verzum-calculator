// Number parsing and formatting.

// Reads what a person typed: "250k", "7.5kk", "1.2kkk", "14,000,000". Returns null for empty, NaN for nonsense.
export function parseNum(txt) {
  const s = String(txt).trim().toLowerCase().replace(/\s+/g, "");
  if (s === "") return null;
  const m = s.match(/^(-?[\d.,]+)(k{0,3}|m|b)?$/);
  if (!m) return NaN;
  let n = m[1];
  const suf = m[2] || "";
  const dots = (n.match(/\./g) || []).length, commas = (n.match(/,/g) || []).length;
  if (dots && commas) n = n.lastIndexOf(",") > n.lastIndexOf(".") ? n.replace(/\./g, "").replace(",", ".") : n.replace(/,/g, "");
  else if (commas) n = (commas === 1 && (suf || /,\d{1,2}$/.test(n))) ? n.replace(",", ".") : n.replace(/,/g, "");
  else if (dots > 1 || (dots === 1 && !suf && /\.\d{3}$/.test(n))) n = n.replace(/\./g, "");
  const mult = suf === "m" ? 1e6 : suf === "b" ? 1e9 : Math.pow(1000, suf.length);
  return parseFloat(n) * mult;
}

// 13873000000 -> "13,873,000,000"
export const full = n => Math.round(n).toLocaleString("en-US");

// 13873000000 -> "13.9kkk"
export function short(n) {
  const a = Math.abs(n);
  const f = (v, u) => {
    let t = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2);
    if (t.includes(".")) t = t.replace(/\.?0+$/, "");
    return t + u;
  };
  if (a >= 1e9) return f(n / 1e9, "kkk");
  if (a >= 1e6) return f(n / 1e6, "kk");
  if (a >= 1e3) return f(n / 1e3, "k");
  return String(Math.round(n));
}

export const pct = p => Math.round(p * 100) + "%";
export const qty = n => (Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : n.toFixed(1));
