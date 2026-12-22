// The site's own settings (the `site` and `icons` rows): what may be used from them. Pure functions.

// A picture address from the data, or "" when it is not a plain https one: it goes into CSS and <img>, so nothing that
// could end a url("…") early gets through. http://localhost is for the local test page.
export const safeAddress = u => (typeof u === "string" && /^(https:\/\/|http:\/\/localhost[:\/])[^\s"'()\\]+$/.test(u) ? u : "");
