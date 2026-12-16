// Translations. To add a language: copy en.js, translate the values, and list it here.
import { useCallback } from "react";
import { useApp } from "../store/useApp.js";
import en from "./en.js";
import pt from "./pt.js";
import namesPt from "./names.pt.js";

export const LANGUAGES = { en: "English", pt: "Português" };
const dictionaries = { en, pt };
const names = { pt: namesPt };   // English needs none: the data is already in English

// The text for a key in a language. Falls back to English, then to `fallback`, then to the key itself.
export function translate(lang, key, vars, fallback) {
  let s = (dictionaries[lang] && dictionaries[lang][key]) ?? en[key] ?? fallback ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : "{" + name + "}"));
  return s;
}

// In a component: const t = useT();  then  t("calc.plan")  or  t("calc.metaLevel", { lv: 75 }).
export function useT() {
  const lang = useApp(s => s.lang);
  return useCallback((key, vars, fallback) => translate(lang, key, vars, fallback), [lang]);
}

// The name of an item, material, scroll, skill or bonus in a language. Unknown names stay as they are.
// Also copes with "X (PvP)", "X / Y" (several items) and bonuses such as "Strength against monsters +2%".
export function translateName(lang, name) {
  const map = names[lang];
  if (!map || typeof name !== "string") return name;
  if (map[name]) return map[name];
  if (name.includes(" / ")) return name.split(" / ").map(x => translateName(lang, x)).join(" / ");
  const m = name.match(/^(.*?)( \(PvP\)| [+-]?\d[\d.,]*%?)$/);
  return m && map[m[1]] ? map[m[1]] + m[2] : name;
}

// In a component: const n = useName();  then  n(item.n).
export function useName() {
  const lang = useApp(s => s.lang);
  return useCallback(name => translateName(lang, name), [lang]);
}

// Shows translated text that contains <b>bold</b> parts or one <a>link</a> (give the link's address as href).
export function Rich({ text, href }) {
  return text.split(/(<b>.*?<\/b>|<a>.*?<\/a>)/g).map((part, i) =>
    part.startsWith("<b>") ? <b key={i}>{part.slice(3, -4)}</b>
    : part.startsWith("<a>") ? <a key={i} href={href}>{part.slice(3, -4)}</a>
    : part
  );
}
