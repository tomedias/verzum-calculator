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
src/store/rows.js           building the page's data from the database rows, and which rows the site cannot do without
src/store/settings.js       starting settings and reading saved settings back in
src/store/shared.js         converting between the page's data and database rows
src/lib/logic.js            the upgrade maths (no React)
src/lib/format.js           number parsing and formatting
src/lib/bills.js            adding up items and Yang for the Pet and Passives tabs
src/lib/passiveTable.js     the Passives tab's tables of what each level gives: which levels to show
src/lib/mount.js            mount levelling rules: which evolutions a level range needs
src/lib/pity.js             the "fails until guaranteed" numbers: database rows, a visitor's temporary numbers, typed input
src/lib/unlucky.js          the Bad luck maths: chance of that many fails, what the player paid, and a simulation of other players
src/lib/luckSaves.js        the Bad luck tab's saved tries, kept in the browser only
src/lib/freshness.js        how old each shared price is, and which ones may be out of date
src/lib/supabase.js         fetch calls to Supabase
src/lib/copy.js             the copy of the database rows kept in the browser
src/lib/serverFile.js       the whole server as one file: making it and reading it
src/lib/site.js             what the "site" row decides: which tabs and languages are shown, and which addresses are safe
src/lib/names.js            item, material and skill names in the page's language
src/lib/keyOrder.js         fixed orders for things the database does not keep in order
src/lib/damage/now.js       a test: the player's bonuses added up from what they say they have ("Calculate from what you have")
src/lib/compare.js          a player's code (what the Damage tab's card holds, as one line of text) and the comparison of two players
src/lib/history.js          price history: records to points and SVG paths for the trend lines (no React)
src/lib/wikiTip.js          the wiki tooltip: item numbers, fetching, cleaning and placing it
src/components/             small shared pieces: Icon, Yang, Chips, Bill, CommitInput, Header, DbBar, StartScreen (shown
                            while there is no data), ErrorBoundary (the message in place of a tab that cannot be
                            shown), Overlay (draws a dialog over the whole window), CopyCode (the "Copy my code" button), Sparkline, PriceChart (the
                            price history trend line and its big chart) and WikiTip (item tooltips)
src/tabs/calculator/        Calculator tab
src/tabs/unlucky/           Bad luck tab: how unlucky an upgrade you already did was
src/tabs/Pet.jsx            Pet tab
src/tabs/Mount.jsx          Mount tab
src/tabs/Passives.jsx       Passives tab
src/tabs/Compare.jsx        Compare tab: what you have next to what another player has, from the code they copied on their Damage tab
src/tabs/Prices.jsx         Prices tab
src/tabs/Scrolls.jsx        Scrolls and rules tab (parts in src/tabs/scrolls/)
src/tabs/Admin.jsx          Admin tab, admins only (sections in src/tabs/admin/, draft and publish in src/store/admin.js)
src/i18n/en.js, pt.js        every piece of interface text, one file per language
src/i18n/index.jsx          the t() and n() helpers and the list of languages
supabase/functions/wiki-tip the Edge Function that passes on the wiki's item tooltips
scripts/                    PowerShell scripts that download the data and read the wiki (see Scripts below)
src/assets/                 the pictures behind the Damage tab (equipment window, alchemy page, talisman panel) and the browser tab icons
tests/                      checks for the parts that need no page (see Checks below)
tests/fixtures/             verzum.json, a copy of the database that the checks run against
```

## Languages

The interface text lives in `src/i18n/en.js` and `src/i18n/pt.js`, with the same keys in both.
In a component, `const t = useT();` then `t("calc.plan")`. To add a language, copy `en.js`, translate the values and list it in `src/i18n/index.jsx`.
Item, material, scroll and skill names come from the database in English. The `names` settings row maps each to its Portuguese name (`{ "pt": { "Clam": "…" } }`), shown with `const n = useName();` then `n(item.n)`. A name missing from that row is shown in English. Which languages the site offers is in its `site` row.

## Shared database

The code holds no game data: items, prices, rules, recipes, icons, names and the site's own name and logo all come from a Supabase database, whose address and publishable key are in `src/config.js`. The site does not start without a database named there.

The rows it needs, in `vz_settings` (one row per key) and `vz_items`:

| Row | Holds | |
| --- | --- | --- |
| `site` | name, logo, tabs, languages, the item shown first, wiki tooltip settings | required |
| `scrolls` | the scroll names | required |
| `materials` | the material names: those for equipment upgrades, and the others | required |
| `icons` | the address of the icon sheet and where each icon sits on it | required |
| `rules` | the default rules | required |
| `recipes` | scroll recipes | required |
| `extra` | pet, mount, tools, biologist and passive data, and the crafted recipes | required |
| `vz_items` | the items and their upgrade steps (at least one) | required |
| `names` | Portuguese names | optional |
| `vnums` | wiki item numbers of materials, scrolls and books | optional |
| `damage`, `damageRecipes` | the Damage tab's bonuses and shop recipes (without `damage` the Damage and Compare tabs are not shown) | optional |
| `crafts` | the items on the Crafting tab | optional |
| `freshness` | after how many days a price is marked as old | optional |

Prices are in `vz_prices` and the "fails until guaranteed" numbers in `vz_pity`.

**Starting, and the saved copy.** The browser keeps a copy of the rows it last loaded (IndexedDB database `vz-data`). The page opens from that copy or from the database, whichever answers first, and the database's answer replaces the copy's. There is no built-in data to fall back on. When the database cannot be reached, a returning visitor sees the site as it was saved, under a strip giving the date of the copy and a **Try again** button; a first-time visitor sees only a message that the database could not be reached, with **Try again**. When a required row is missing or malformed and there is no usable copy, the page says the site is not set up yet, and the browser console names the rows.

**When a row holds something unexpected.** An optional row that cannot be used is left out, with what it feeds (without usable damage data there is no Damage tab); a tab that cannot be shown because of its data gives a message in its place while the other tabs keep working; and a required row that is missing or malformed counts as "not set up", as above. The browser console says what was wrong.

**Pictures.** The logo, the icon sheet and the crafting icons are in the public `vz-icons` storage bucket, which takes files of up to 2 MB.

**Download this server.** The Admin tab's **Download this server as a file** button reads the database afresh and saves every price, settings row, item and guarantee number in one JSON file. Pictures are in it as addresses, not as files.

**Changing what the Admin tab cannot edit.** The rows `site`, `scrolls`, `materials`, `icons`, `names`, `vnums`, `damage`, `damageRecipes` and `freshness` are changed with SQL in the Supabase SQL Editor (the scripts below write it for `icons`, `vnums` and `damage`).

These SQL scripts set the database up; they are kept outside the repository and are run once each in the Supabase SQL Editor:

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

How old the prices are: every shared price shows when it was last saved ("updated 3 days ago"). A price older than 30 days, or a starting price no editor has saved yet, is marked as possibly out of date, on the Prices tab and next to every total that uses it; from 7 days it turns orange. Editors can press **Still right** under such a price and save, to date it today, and can see who saved each price (visitors cannot).

## Item tooltips from the wiki

Hovering an icon (or tabbing to a plan step) shows the item's tooltip from the Verzum wiki: its bonuses at that upgrade level, sockets, who can wear it and the blessing count. `src/components/WikiTip.jsx` is mounted once and reacts to anything with `data-tip="<wiki item number>"`; `Icon` adds it by itself.

- Equipment: the wiki number is the item's `id` (its +0) plus the upgrade level.
- Materials, scrolls and books: the `vnums` row, made with `scripts/fetch-vnums.ps1` (run it again when new materials are added).
- Crafting items: the "Wiki item number" an admin gives them in the Admin tab.

The wiki does not let other sites call it, so the page asks the Supabase Edge Function `wiki-tip` (`supabase/functions/wiki-tip/index.ts`), which calls the wiki, keeps only what the tooltip needs and adds the headers browsers need. It is public and read-only, deployed with "Verify JWT" off. The `site` row can turn tooltips off.

## Scripts

Run them from the repo folder in Windows PowerShell:

```
powershell -ExecutionPolicy Bypass -File scripts\fetch-server.ps1
powershell -ExecutionPolicy Bypass -File scripts\fetch-vnums.ps1
powershell -ExecutionPolicy Bypass -File scripts\fetch-damage.ps1
powershell -ExecutionPolicy Bypass -File scripts\fetch-blessing.ps1
```

`fetch-icons.ps1` takes lists, which `-File` cannot pass, so call it from inside PowerShell:

```
Set-ExecutionPolicy -Scope Process Bypass -Force    # once per window
& .\scripts\fetch-icons.ps1 -Names "Rank Token","Love bracelet" -Pages rank,buffi_system
& .\scripts\fetch-icons.ps1 -Names "Love bracelet" -Vnums @{ "Love bracelet" = 12345 }    # the wiki item number, when no page shows the item
```

Every script but `fetch-server.ps1` first runs it, so they work from what the database holds now (and rewrite `tests/fixtures/verzum.json`). None of them writes to the database: they write `.sql` files (git-ignored) in the repo folder, for you to read and run in the Supabase SQL Editor. Each removes its own earlier `.sql` file when it starts, so a file that is there comes from the last run that succeeded.

- `fetch-server.ps1`: downloads the database into `tests/fixtures/verzum.json`.
- `fetch-vnums.ps1`: looks up wiki item numbers and writes `supabase-vnums.sql`, which replaces the `vnums` row. It never drops a name the row has, writes nothing when a request to the wiki fails, and ends with what would change. Add by hand any it did not find and you need.
- `fetch-damage.ps1`: reads the damage bonuses from the wiki (many requests) and writes `supabase-damage.sql`, which replaces the `damage` row. It writes nothing when a part the row has comes out empty, or when no set or no rank has a bonus any more. Read its summary before running the SQL.
- `fetch-icons.ps1`: adds icons to the sheet. It writes the new sheet to `scripts/out/sprite-<date>-<time>.png` and `supabase-icons.sql`. **First** upload the picture to the `vz-icons` bucket, folder `site`, **then** run the SQL, and do both before running the script again.
- `fetch-blessing.ps1`: reads the "fails until guaranteed" numbers from the wiki into `supabase-pity-from-wiki.sql`.

`server-file.ps1` is the code they share.

## Checks

`tests/` holds checks for the code that needs no page. They run in a browser, without Node: serve the project folder with any static server, for example `python -m http.server`, and open each `.html` page in `/tests/` (`index.html` has the guarantee number checks). A page lists each check as PASS or FAIL.

The checks run against `tests/fixtures/verzum.json`; `scripts/fetch-server.ps1` refreshes it from the database.

## Publishing

Every push to `main` is built and published by `.github/workflows/deploy.yml`.
The repository needs Settings > Pages > Source set to **GitHub Actions**.

## Copyright

Copyright © 2026 Tomé Dias. All rights reserved. The code is public only so the site can be published: no one may copy, change, reuse or host it without written permission. See [LICENSE](LICENSE). Game names, item data, icons and the Verzum name and logo belong to their owners.
