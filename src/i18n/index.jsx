// Translations. To add a language: copy en.js, translate the values, and list it here.
import { useCallback } from "react";
import { useApp } from "../store/useApp.js";
import en from "./en.js";
import pt from "./pt.js";
import { translateName } from "../lib/names.js";

export const LANGUAGES = { en: "English", pt: "Português" };
const dictionaries = { en, pt };

// The text for a key in a language. Falls back to English, then to `fallback`, then to the key itself.
export function translate(lang, key, vars, fallback) {
  let s = (dictionaries[lang] && dictionaries[lang][key]) ?? en[key] ?? fallback ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : "{" + name + "}"));
  return s;
}

// In a component: const t = useT();  then  t("calc.plan")  or  t("calc.metaLevel", { lv: 75 }).
// Any text may also use {site}, the server's name from the data (empty on the start screen, before there is any).
export function useT() {
  const lang = useApp(s => s.lang);
  const site = useApp(s => (s.data ? s.data.site.name : ""));
  return useCallback((key, vars, fallback) => translate(lang, key, { site, ...vars }, fallback), [lang, site]);
}

// The name of an item, material, scroll, skill or bonus in the page's language (see lib/names.js).
// In a component: const n = useName();  then  n(item.n).
export function useName() {
  const names = useApp(s => s.data.names[s.lang]);
  return useCallback(name => translateName(names, name), [names]);
}

// Shows translated text that contains <b>bold</b> parts or one <a>link</a> (give the link's address as href).
export function Rich({ text, href }) {
  return text.split(/(<b>.*?<\/b>|<a>.*?<\/a>)/g).map((part, i) =>
    part.startsWith("<b>") ? <b key={i}>{part.slice(3, -4)}</b>
    : part.startsWith("<a>") ? <a key={i} href={href}>{part.slice(3, -4)}</a>
    : part
  );
}
