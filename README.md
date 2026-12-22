# Upgrade Radar

[![CI](https://github.com/GabrielSGallo/upgrade-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/GabrielSGallo/upgrade-radar/actions/workflows/ci.yml)
[![QE Live contract](https://github.com/GabrielSGallo/upgrade-radar/actions/workflows/contract.yml/badge.svg)](https://github.com/GabrielSGallo/upgrade-radar/actions/workflows/contract.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A browser extension that adds a **ranked "best upgrades" panel** to
[QE Live](https://questionablyepic.com/live/)'s Upgrade Finder, the gear tool
World of Warcraft healers use.

QE Live scores every item you could get, but spreads the results over tabs
(Raid, Dungeon, Crafted, Delves), raids, bosses and difficulty variants. To
find your single best upgrade you have to open everything. Upgrade Radar reads
the whole report at once and puts the answer on the page.

![Upgrade Radar on a QE Live report](docs/screenshot.png)

> Unofficial. Not affiliated with or endorsed by QE Live or Blizzard
> Entertainment.

## Features

- **Best upgrade at a glance**: the top item, its slot, item level, boss and raid
  (or dungeon), and the % gain.
- **Three views**: _Top_ (all sources, ranked), _By source_ (which boss or dungeon
  is worth running) and _By slot_ (your best option for each slot).
- **Filters** by content (Raid, Mythic+, Crafted, Delves) and by how you get the
  item (as it drops, upgraded, upgraded bonus roll). Your choices are saved.
- **Stat weights from a priority list**: in a character's settings on QE Live,
  click the stats from most to least important (as a guide or
  [Archon](https://www.archon.gg/) lists them) and the weights already there are
  handed out in that order. You see before and after, and nothing is saved until
  you press QE Live's own _Save_.
- **Weights in use, next to the Content selector**: QE Live keeps separate
  weights for Raid and Dungeon and doesn't say which ones a result uses. In
  Upgrade Finder and Top Gear, Upgrade Radar shows them, and whether they are
  yours or QE Live's defaults.
- **Your weights survive a reload**: QE Live forgets edited weights when the page
  reloads. Upgrade Radar remembers what you saved, for every healer spec, and
  puts it back with one click.
- **Works with QE Live as a single-page app**: appears when you press _Go!_ and
  leaves when you go back. It never runs on other sites.
- **English and Brazilian Portuguese**: an EN / PT-BR switch in the panel changes
  the text, item names, number format and Wowhead links at once, and is
  remembered. It starts in your browser's language. The extension's name and
  description in the browser are translated too.
- **Resilient**: if item data can't be read, the ranking still works and shows
  item ids; a missing report is retried while QE Live is still saving it.
- **Accessible**: keyboard friendly, ARIA tabs and toggles, WCAG AA contrast
  (checked by axe in the end-to-end tests).

## Install

### From a release (recommended)

1. Download the zip for your browser from
   [Releases](https://github.com/GabrielSGallo/upgrade-radar/releases).
2. Unzip it.
3. Load it:
   - **Edge**: `edge://extensions` â†’ turn on _Developer mode_ â†’ _Load unpacked_ â†’
     pick the folder.
   - **Chrome / Brave / Opera**: `chrome://extensions` â†’ _Developer mode_ â†’
     _Load unpacked_.
   - **Firefox**: `about:debugging#/runtime/this-firefox` â†’ _Load Temporary Add-on_
     â†’ pick `manifest.json`. Firefox asks you to allow access to
     questionablyepic.com the first time.
4. Open a report on QE Live's Upgrade Finder.

### From source

```sh
npm ci
npm run build        # Chrome/Edge build in .output/chrome-mv3
npm run build:firefox
```

## How it works

```mermaid
flowchart LR
  A[QE Live report page] -->|report id from URL| B[getUpgradeReport API]
  A -->|script already loaded by the page| C[QE Live bundle]
  B --> D[parseReport<br/>validates the JSON]
  C --> E[extractGameData<br/>items, bosses, dungeons, names]
  E -.->|cached per QE Live build| F[(extension storage)]
  D --> G[buildUpgrades + rankUpgrades]
  E --> G
  G --> H[Panel on the page]
```

1. When the URL is `/live/upgradereport/<id>`, the content script fetches the
   report from the same public endpoint QE Live itself uses to open shared
   reports. It holds every scored item: id, item level, % gain, content and
   difficulty.
2. Item names, icons, slots and drop sources aren't in the report: QE Live
   resolves them in the browser from data shipped in its JavaScript bundle.
   Upgrade Radar reads that same bundle (already in the browser cache) and
   extracts only what it needs. The result is cached and keyed by the bundle's
   content hash, so it is read again only when QE Live deploys.
3. The rows are joined, filtered, deduplicated (one entry per item and source,
   as its best variant) and ranked.

### Stat weights

![Entering a stat priority in QE Live's character settings](docs/weights.png)

A stat priority says which stat comes first, not by how much, so Upgrade Radar
never turns it into new numbers: it reorders the four secondary weights already
in QE Live's form, which keeps their scale. QE Live recommends its defaults for
most situations, and _Reset to Defaults_ brings them back. For specs QE Live
scores by simulation instead of weights, the helper says that changing them may
have little effect.

![The weights in use, shown under the Content selector](docs/weights-in-use.png)

Two things about QE Live are easy to miss, so Upgrade Radar points them out:

- Weights apply to the Content selected when you saved them. The home page has no
  such selector; it edits the weights of the Content last chosen in a tool.
- Edited weights last until the page reloads; QE Live then goes back to its
  defaults. Upgrade Radar remembers the weights you saved, for each spec, content
  and playstyle, and offers them back in the tool. It never applies them on its
  own, and _Reset to Defaults_ makes it forget them.

![Weights saved before a reload, offered back](docs/weights-restore.png)

That is also why the extension reads the weights from the running page rather
than from what QE Live saved: a small script in the page's own JavaScript world
looks them up and answers the content script (`src/page`). If QE Live changes
inside, it shows nothing instead of something wrong.

The helper links to Archon but reads nothing from it:
[its terms](https://www.archon.gg/wow/articles/help/rpg-logs-api-terms-of-service)
don't allow extracting data from the site, so you enter the order yourself.

### Privacy and permissions

- Host access: `https://questionablyepic.com/*` only. No popup, no background
  page, no other sites.
- `storage`: your filter choices, the stat weights you saved and the cached item
  data, on your machine.
- Nothing is sent anywhere. The only requests go to QE Live, for data the page
  you are viewing already uses.

## Development

| Command                 | What it does                                            |
| ----------------------- | ------------------------------------------------------- |
| `npm run dev`           | Chrome with the extension and hot reload                |
| `npm run dev:edge`      | Same, in Edge                                           |
| `npm run build`         | Production build (`build:edge`, `build:firefox` too)    |
| `npm run zip`           | Store-ready zip (`zip:edge`, `zip:firefox` too)         |
| `npm run check`         | Typecheck, lint, format check, unit tests with coverage |
| `npm run test:watch`    | Unit and component tests in watch mode                  |
| `npm run test:e2e`      | Build, then run the end-to-end tests                    |
| `npm run test:contract` | Check the real QE Live site still matches our parsers   |

Stack: [WXT](https://wxt.dev) (Manifest V3, cross-browser), TypeScript (strict),
[Preact](https://preactjs.com), Vitest, Testing Library, Playwright, axe-core,
ESLint (`strictTypeChecked`) and Prettier.

### Project structure

```
src/
  core/          Pure logic, no browser APIs
    report.ts      Validates QE Live's report JSON
    game-data.ts   Extracts items, bosses and dungeons from QE Live's bundle
    js-string.ts   Reads JavaScript string literals safely
    ranking.ts     Joins, filters, deduplicates and ranks upgrades
    weights.ts     Hands out stat weights in priority order
    qe-character.ts  Reads QE Live's saved spec, content and model settings
    weights-state.ts Validates the weights read from the page
    i18n.ts        English and Portuguese strings and labels
  services/
    qe-client.ts   Fetching with retries, bundle discovery, caching
    weight-memory.ts Remembers the stat weights the user saved
    extension-store.ts
  ui/            Preact components and preferences
  content/       Mounts the panel on report pages and the weight helper in
                 QE Live's character dialog
  page/          Runs in the page's world: reads the weights QE Live is using
  entrypoints/   The content scripts: wire real browser APIs together
tests/
  unit/ component/   Vitest + Testing Library
  contract/          Runs against the real QE Live
  fixtures/          Synthetic report and bundle (no real user data)
e2e/                 Playwright: the built extension on a mocked QE Live
```

## Testing

The project is built test-first around one risk: **it depends on a site it
doesn't control**. Each layer catches a different kind of failure.

| Layer         | Tool               | What it proves                                                                                                              |
| ------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Unit          | Vitest             | Parsers, ranking, i18n, retries and caching behave correctly, including malformed input, timeouts and aborts.               |
| Component     | Testing Library    | The panel works as a user sees it: loading, errors and retry, filters, tabs, minimise, saved preferences, Portuguese UI.    |
| End-to-end    | Playwright         | The **built extension** works in a real browser on a mocked QE Live: single-page navigation, retries, persistence, caching. |
| Accessibility | axe-core           | No WCAG violations in any view (run inside the end-to-end suite).                                                           |
| Contract      | Vitest + real site | QE Live still ships the data shapes we parse. Runs weekly in CI, so upstream changes are caught early.                      |

- Coverage thresholds are enforced in CI (90% lines, statements and functions;
  85% branches). The suite is currently at ~99%.
- Fixtures are synthetic: they mimic QE Live's formats without copying its code
  or any player's data.
- Every bug found on the real site gets a regression test first. Example: QE Live
  uses Cloudflare's Rocket Loader, which moves `<script>` tags around; both a
  unit test and an end-to-end test reproduce it.

Run the end-to-end tests locally with `npm run test:e2e` (run
`npx playwright install chromium` once). To use your installed Edge instead,
set `E2E_CHANNEL=msedge`.

## Releasing

Push a tag like `v0.2.0`. The release workflow runs every check, builds the
Chrome, Edge and Firefox zips and attaches them to a GitHub release.

## License

[MIT](LICENSE)
