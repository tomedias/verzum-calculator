# Verzum upgrade calculator

Unofficial fan-made tool, not affiliated with Verzum. It works out upgrade costs for equipment, pets and passive skills.

Built with React and Vite, in plain JavaScript (JSX).

## Working on it

You need [Node.js](https://nodejs.org) (the LTS version).

```
npm install      # once, downloads the libraries
npm run dev      # starts a local copy that reloads as you edit
npm run build    # makes the finished site in dist/
```

## Where things are

```
index.html                  the page shell
src/main.jsx                starts React
src/App.jsx                 header, tabs and footer
src/styles.css              all the styling
src/config.js               the database address and publishable key
src/store/useApp.js         the store (zustand): data, settings, database state and every action
src/store/settings.js       starting settings and reading saved settings back in
src/store/shared.js         converting between the page's data and database rows
src/lib/logic.js            the upgrade maths (no React)
src/lib/format.js           number parsing and formatting
src/lib/bills.js            adding up items and Yang for the Pet and Passives tabs
src/lib/mount.js            mount levelling rules: which evolutions a level range needs
src/lib/pity.js             the "fails until guaranteed" numbers: database rows, a visitor's temporary numbers, typed input
src/lib/unlucky.js          the Bad luck maths: chance of that many fails, what the player paid, and a simulation of other players
src/lib/luckSaves.js        the Bad luck tab's saved tries, kept in the browser only
src/lib/freshness.js        how old each shared price is, and which ones may be out of date
src/lib/supabase.js         fetch calls to Supabase
src/lib/history.js          price history: records to points and SVG paths for the trend lines (no React)
src/lib/wikiTip.js          the wiki tooltip: item numbers, fetching, cleaning and placing it
src/components/             small shared pieces: Icon, Yang, Chips, Bill, CommitInput, Header, DbBar, Sparkline,
                            PriceChart (the price history trend line and its big chart) and WikiTip (item tooltips)
src/tabs/calculator/        Calculator tab
src/tabs/unlucky/           Bad luck tab: how unlucky an upgrade you already did was
src/tabs/Pet.jsx            Pet tab
src/tabs/Mount.jsx          Mount tab
src/tabs/Passives.jsx       Passives tab
src/tabs/Prices.jsx         Prices tab
src/tabs/Scrolls.jsx        Scrolls and rules tab (parts in src/tabs/scrolls/)
src/tabs/Admin.jsx          Admin tab, admins only (sections in src/tabs/admin/, draft and publish in src/store/admin.js)
src/i18n/en.js, pt.js        every piece of interface text, one file per language
src/i18n/names.pt.js        Portuguese names of items, materials, scrolls, skills and bonuses
src/i18n/index.jsx          the t() and n() helpers and the list of languages
src/data/                   built-in items, icon positions and starting values (the fallback when the database is unreachable),
                            and vnums.js: the wiki item numbers of materials and scrolls
supabase/functions/wiki-tip the Edge Function that passes on the wiki's item tooltips
scripts/                    one-off PowerShell scripts that read the wiki (blessing numbers, item numbers)
src/assets/                 the icon sheet and the logo
tests/                      checks for the parts that need no page (see Checks below)
```

## Languages

The interface text lives in `src/i18n/en.js` and `src/i18n/pt.js`, with the same keys in both.
In a component, `const t = useT();` then `t("calc.plan")`. To add a language, copy `en.js`, translate the values and list it in `src/i18n/index.jsx`.
Item, material, scroll and skill names come from the game data in English. `src/i18n/names.pt.js` maps each to its Portuguese name, shown with `const n = useName();` then `n(item.n)`. A name missing from that file is shown in English.

## Shared database

The site reads prices, rules, recipes, item data and the "fails until guaranteed" numbers from a Supabase database, and falls back to the built-in data when it cannot be reached. Two SQL scripts set it up; they are kept outside the repository and are run once each in the Supabase SQL Editor:

- `supabase-setup.sql`: the tables for prices, settings and items, and the list of editors (`vz_editors`).
- `supabase-admin-pity.sql`: the `role` of each editor and the `vz_pity` table.
- `supabase-price-history.sql`: the `vz_price_history` table. The database adds a record itself whenever a price really changes, and keeps the last 30 days.
- `supabase-admin-only.sql`: lets only admins write settings and items (prices stay open to editors), and sets up the `vz-icons` image bucket that only admins can upload to.
- `supabase-price-freshness.sql`: marks which prices an editor has saved (the rest are starting prices), hides who saved each row (editors' emails) from the public, and lets editors see who saved each price.

Who can change what (the database enforces this, not only the page):

- **Editors** (any email in `vz_editors`) sign in at the top right. Their price changes stay in their browser until they press **Save prices to database** on the Prices tab; then everyone gets them.
- **Admins** (`role = 'admin'` in `vz_editors`) can do the same, and also get the **Admin** tab: scroll and crafted recipes, "fails until guaranteed" numbers, items and their upgrade steps, the default rules, the pet, mount, tool, biologist and passive data, and the crafting items visitors can pick on the Crafting tab (each with a name, a Portuguese name and an uploaded icon, kept in the public `vz-icons` storage bucket). Changes collect in a draft kept in their browser (with undo and redo) until they review and publish them.
- **Everyone**: rule changes on the Scrolls and rules tab, and "fails until guaranteed" numbers typed on the Calculator tab, stay in their own browser only. Scroll recipes cannot be changed outside the Admin tab.
- **Price history**: every shared price change of the last 30 days is shown as a trend line under the price (click it for a bigger chart). Nobody writes it by hand: the database records it when a price is saved. Admins can remove a mistaken record in the Admin tab.
- **Saved tries** on the Bad luck tab stay in that browser only (key `vz-luck-saves`); the fails typed there are forgotten when the tab is left.
- **Reset to shared prices** on the Prices tab drops the prices changed in this browser.

How old the prices are: every shared price shows when it was last saved ("updated 3 days ago"). A price older than 30 days, or a starting price no editor has saved yet, is marked as possibly out of date, on the Prices tab and next to every total that uses it; from 7 days it turns orange. Editors can press **Still right** under such a price and save, to date it today, and can see who saved each price (visitors cannot). When the shared prices cannot be loaded, the Prices tab says the built-in prices are shown and how old they are (`PRICES_AS_OF` in `src/data/defaults.js`: change it whenever the built-in prices are updated).

## Item tooltips from the wiki

Hovering an icon (or tabbing to a plan step) shows the item's tooltip from the Verzum wiki: its bonuses at that upgrade level, sockets, who can wear it and the blessing count. `src/components/WikiTip.jsx` is mounted once and reacts to anything with `data-tip="<wiki item number>"`; `Icon` adds it by itself.

- Equipment: the wiki number is the item's `id` (its +0) plus the upgrade level.
- Materials, scrolls and books: `src/data/vnums.js`, made by `scripts/fetch-vnums.ps1` (run it again when new materials are added).
- Crafting items: the "Wiki item number" an admin gives them in the Admin tab.

The wiki does not let other sites call it, so the page asks the Supabase Edge Function `wiki-tip` (`supabase/functions/wiki-tip/index.ts`), which calls the wiki, keeps only what the tooltip needs and adds the headers browsers need. It is public and read-only, deployed with "Verify JWT" off. Without the database configured, there are no tooltips.

## Checks

`tests/` holds checks for the code that needs no page. They run in a browser, without Node: serve the project folder with any static server, for example `python -m http.server`, and open `/tests/`. The page lists each check as PASS or FAIL.

## Publishing

Every push to `main` is built and published by `.github/workflows/deploy.yml`.
The repository needs Settings > Pages > Source set to **GitHub Actions**.

## Copyright

Copyright © 2026 Tomé Dias. All rights reserved. The code is public only so the site can be published: no one may copy, change, reuse or host it without written permission. See [LICENSE](LICENSE). Game names, item data, icons and the Verzum name and logo belong to their owners.
