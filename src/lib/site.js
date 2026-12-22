// The site's own settings (the `site` and `icons` rows): what may be used from them. Pure functions.

// A picture address from the data, or "" when it is not a plain https one: it goes into CSS and <img>, so nothing that
// could end a url("…") early gets through. http://localhost is for the local test page.
export const safeAddress = u => (typeof u === "string" && /^(https:\/\/|http:\/\/localhost[:\/])[^\s"'()\\]+$/.test(u) ? u : "");

// The tabs to offer: the site's own list, in its order, cut to those the code has. `admin` is never one of them (the
// header adds it for admins), and Damage needs its data. Never empty: the code's first tab at least.
export function tabsOf(site, known, hasDamage) {
  const tabs = site.tabs.filter(id => known.includes(id) && id !== "admin" && (id !== "damage" || hasDamage));
  return tabs.length ? tabs : [known[0]];
}

// The languages to offer: the site's own list cut to those the code has texts for, or English when none is left.
export function languagesOf(site, known) {
  const languages = site.languages.filter(l => known.includes(l));
  return languages.length ? languages : ["en"];
}
