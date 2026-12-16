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
src/lib/supabase.js         fetch calls to Supabase
src/components/             small shared pieces: Icon, Yang, Chips, Bill, CommitInput, Header, DbBar
src/tabs/calculator/        Calculator tab
src/tabs/Pet.jsx            Pet tab
src/tabs/Passives.jsx       Passives tab
src/tabs/Prices.jsx         Prices tab
src/tabs/Scrolls.jsx        Scrolls and rules tab (parts in src/tabs/scrolls/)
src/data/                   built-in items, icon positions and starting values (the fallback when the database is unreachable)
src/assets/                 the icon sheet and the logo
```

## Publishing

Every push to `main` is built and published by `.github/workflows/deploy.yml`.
The repository needs Settings > Pages > Source set to **GitHub Actions**.
