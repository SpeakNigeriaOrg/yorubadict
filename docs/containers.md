# Containers

What runs in this repo, in which runtime, and which code is shared across those
boundaries. This is level 2 of the [C4 model](https://c4model.com): one step
inside the [system context](context-and-data-flow.md#system-context).

The important thing at this level is **which modules are deliberately shared**
between the build, the browser and the tools. Each one is shared because a
second copy drifted, or would have.

```mermaid
flowchart TB
  subgraph build["Build · Node 22, zero npm dependencies"]
    normalize["build/normalize.mjs<br/>orchestrator, floors, budgets"]
    lib["build/lib/*.mjs<br/>relationships · validator · search-index ·<br/>slugs · continuity · prerender · tasks · blocks"]
    address["build/lib/address.mjs<br/>THE address-folding rule · L28"]
    checks["check-search-agreement.mjs ·<br/>check-search-drift.mjs"]
  end

  subgraph browser["Browser · static, no backend"]
    app["public/app.js<br/>routing, search UI, boot after paint · L45"]
    entryr["public/entry-render.js<br/>entry markup"]
    pager["public/page-render.js<br/>hand-written pages"]
    rel["public/english-relevance.js<br/>rankQuery + scorer · L41"]
    sw["public/sw.js<br/>offline cache keyed on build stamp · L42"]
    an["public/analytics/*<br/>consent, track"]
  end

  subgraph data["Committed data"]
    ledger[("data/url-slugs.json · L26")]
    hist[("data/address-history.json")]
    freq[("data/frequency/*")]
    pubdata[("public/data/*.json<br/>owned by refresh.yml · L23")]
    fixture[("build/fixtures/search_agreement.json<br/>shared with the platform")]
  end

  subgraph slugs["tools/slugs · Python 3 (stdlib) + Node"]
    seed["seed · propose · review · check (.py)"]
    weekly["changes.mjs · rekey.mjs"]
  end

  subgraph wtools["tools/wiktionary · Python + Pywikibot (venv)"]
    etymid["etymid.py · pointers.py · account.py"]
    records[("records/ (audit, committed)")]
  end

  ci["GitHub Actions<br/>refresh.yml · changes.yml"]
  dev["server/dev-server.mjs<br/>local only"]
  trace["tools/trace<br/>CDP tracing, PSI"]
  tests["test/*.test.mjs · node --test"]

  normalize --> lib
  lib --> address
  lib -- "imports to prerender" --> entryr
  lib -- "imports to prerender" --> pager
  checks -- "loads the browser's file" --> rel
  app --> entryr & pager & rel
  address -. "page names reserved" .-> pager

  ledger --> lib
  freq --> lib
  lib --> pubdata
  lib --> hist
  fixture --> checks

  seed -- "node build/print-address-groups.mjs<br/>(no Python copy of the fold)" --> address
  weekly --> lib
  weekly --> ledger
  etymid -- "reads" --> pubdata
  etymid --> records

  ci --> normalize
  ci --> weekly
  ci --> seed
  tests --> lib & entryr & pager & app
  dev --> browser
```

## Containers

| Container | Runtime | Entry points | Writes | Notes |
|---|---|---|---|---|
| **Build** | Node ≥ 18 (22 on Cloudflare via `.node-version`), no npm deps | `npm run build` → `build/normalize.mjs` | `public/data/*`, `public/**/*.html`, `sitemap.xml`, `_redirects`, `build/validation-report.json`, `data/address-history.json`, `build/refresh-summary.md` | Never writes `data/url-slugs.json` ([L26](lessons.md#l26)) |
| **Browser app** | Any modern browser; ES modules | `public/index.html` → `app.js` | — | Fetches `/data/entries.json` + `/data/search-index.json` *after* first paint ([L45](lessons.md#l45)); everything else lazily |
| **Service worker** | Browser | `public/sw.js` | Cache named after `version.json` | One visit makes every word work offline ([L42](lessons.md#l42)) |
| **tools/slugs** | Python 3 stdlib + Node | `seed.py`, `propose.py`, `review.py`, `check.py`; `changes.mjs`, `rekey.mjs` | `data/url-slugs.json`; `work/` (ignored) | Python asks Node for groupings, so the fold exists once ([L28](lessons.md#l28)) |
| **tools/wiktionary** | Python venv, Pywikibot, mwparserfromhell | `etymid.py`, `pointers.py`, `account.py` | Wiktionary; `records/` | Reads `public/data/wiktionary-tasks.json` and `entries.json`. The only container that writes outside the repo ([L31](lessons.md#l31)) |
| **Workflows** | GitHub Actions, ubuntu, Node 24 | `refresh.yml`, `changes.yml` | Commits, PR, issue | [weekly-refresh.md](weekly-refresh.md) |
| **Checks** | Node | `npm test`, `npm run check:search`, `check:drift`, `test:paint` | — | `test:paint` opens Chrome, so it isn't part of `npm test` |
| **Dev server** | Node | `npm run serve` | — | Mirrors production: no catch-all, real `404.html` ([L30](lessons.md#l30)) |
| **tools/trace** | Node (CDP over the built-in WebSocket) | `npm run trace`, `trace:prod`, `psi` | — | Sees raster and compositor work that Lighthouse files as "Unattributable" |
| **tools/curriculum** | Node | `find-units.mjs` | — | Finds word families. Their output was written by hand into `page-render.js` |

## Shared on purpose

| Module | Shared between | Why one copy | Lesson |
|---|---|---|---|
| `build/lib/address.mjs` | Build, `tools/slugs` (Python via `print-address-groups.mjs`, Node by import), and `wiktionary-tasks.mjs`'s proposed etymid names (`wordFromDefinition`) | A second copy that disagrees doesn't fail. It files a word at an address the site never serves. The `hesheit` etymid on en.wiktionary came from an old copy | [L28](lessons.md#l28) |
| `public/english-relevance.js` | Browser, `check-search-agreement.mjs`, `check-search-drift.mjs` | A checker testing a reimplementation tests the wrong thing | [L41](lessons.md#l41) |
| `public/entry-render.js`, `public/page-render.js` | Browser, `build/lib/prerender.mjs` | The prerendered page and the live page must be the same markup | [L30](lessons.md#l30) |
| `build/lib/continuity.mjs` | Build (serving), `rekey.mjs` and `changes.mjs` (recording) | The ledger has to say what the site does | [L25](lessons.md#l25) |
| `build/lib/orthography.mjs` | Build (relationships, search), duplicated **on purpose** in `public/app.js` | The browser must fold queries the way the build folded headwords, and sharing code would need a front-end build step. Kept small. Change both | [L12](lessons.md#l12) |
| `build/fixtures/search_agreement.json` | This repo, `yoruba_student_dict_platform` | Two engines drifted into two algorithms | [L22](lessons.md#l22), [L41](lessons.md#l41) |
| `analytics/events.schema.json` | This repo and two sibling sites (`analytics/copy-to-siblings.mjs`) | A property spelled `levelId` here can't become `level_id` there | — |
