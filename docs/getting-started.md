# Getting started

A first day: read the [Primer](primer.md) and the [Product tour](product-tour.md) (about 20 minutes), build and run the site, run the tests, then read the "How it works" documents in order (see [README.md](README.md)). None of this needs Python, a Wiktionary account or any credentials.

## Who's who

| Name | What it is | Who runs it |
|---|---|---|
| **Speak Nigeria** | The nonprofit behind the dictionary. It also runs paid Yorùbá courses and free games at games.speaknigeria.org | Us |
| **yorubadict** (this repo) | The site at yorubadict.com, named *Sọ̀rọ̀ Sókè, The People's Yorùbá Dictionary* | Us |
| **Wiktionary** | The volunteer-written dictionary every entry comes from. We hold no words of our own | The Wiktionary community |
| **wiktextract** | The program that turns Wiktionary pages into JSON | An independent project, the software behind kaikki.org |
| **kaikki-yoruba** | Our repo that runs wiktextract over Wiktionary's Yorùbá pages, normalizes the records, and publishes a weekly release | Us |
| **yoruba_student_dict_platform** | A related project that uses the same release to build a student dictionary. It shares a search test fixture with this repo | Us |
| **Cloudflare Pages** | Builds and hosts yorubadict.com on every push to `main` | Hosting provider |

Contact for the project: hello@speaknigeria.org, as listed on the site's About Speak Nigeria page. *Open question: who should a new contributor ask day to day, and where?*

## Set up and run it

You need **Node 22** (the version Cloudflare builds with; CI uses 24, and `package.json` allows 18 and up) and git. There are no npm dependencies.

```
git clone https://github.com/SpeakNigeriaOrg/yorubadict.git
cd yorubadict
npm run build    # downloads the dictionary and writes the site; about 35 s
npm run serve    # http://localhost:8080
npm test
```

Notes:

- **The build needs the network.** It downloads kaikki-yoruba's latest release (about 13 MB), then writes an HTML page for every word: about 7,100 listed in the sitemap, plus about 3,500 pages that forward a single-word spelling to its word. These files are gitignored.
- **The offline sample build doesn't work.** `npm run build -- data/sample.entries.json` stops with "6267 addresses lost their entry this week": the address ledger expects the whole dictionary, so 16 entries look like a mass deletion ([revisions.md](revisions.md) #29). The top-level README still recommends it.
- **A local build rewrites the tracked files in `public/data/`.** Don't commit them; the Monday refresh owns them ([L23](lessons.md#l23)). `git checkout public/data` restores them.
- **`npm test` takes about a minute.** Four tests in `test/app-boot.test.mjs` each wait about 5 seconds for a paint signal the test stub never sends, and a 30-second timer in `app.js` keeps the process open after the last test ([testing.md](testing.md#possible-new-tests) #8). **Nine tests are skipped** unless `python3` is on your PATH.
- **`npm run check:search`** checks search ranking against the shared fixture, using the data you built.

The Python tools are separate and optional. `tools/slugs` (naming web addresses) uses the standard library, except `propose.py`'s Batches API route, which needs the `anthropic` package. `tools/wiktionary` (editing Wiktionary) needs its own virtualenv and an account. Each has a README.

## Repo map

| Path | Contents |
|---|---|
| `build/normalize.mjs` | The build: one script that runs every stage below |
| `build/lib/relationships.mjs` | Decides which entry and which meaning each reference points at. Most of the meaning inference is here |
| `build/lib/slugs.mjs`, `continuity.mjs`, `address.mjs` | Web addresses: reading the ledger, matching renamed entries, folding spellings |
| `build/lib/search-index.mjs` | Builds the search index |
| `build/lib/validator.mjs`, `wiktionary-tasks.mjs` | The data-quality report and the Contribute list |
| `build/lib/prerender.mjs` | Writes the HTML pages, the sitemap and redirects |
| `public/` | The deployed site: `app.js`, `entry-render.js`, `page-render.js` (the hand-written pages), `english-relevance.js` (search ranking), `sw.js` (offline) |
| `public/data/` | Generated data the browser downloads. Written by the weekly refresh |
| `data/url-slugs.json` | The address ledger: the English word in every page's address. Edited by people and the weekly sheet, never by the build |
| `tools/slugs/` | Python and Node tools for naming addresses and the weekly sheet |
| `tools/wiktionary/` | Python tools that write approved edits to Wiktionary |
| `test/`, `build/lib/*.test.mjs` | Tests (`npm test`) |
| `.github/workflows/` | The Monday refresh and the weekly sheet check |
| `docs/` | These documents |

## Access you'll need

None of this is needed to read, build or test. Ask for it when the work requires it.

| Access | Needed for |
|---|---|
| Write access to `SpeakNigeriaOrg/yorubadict` on GitHub | Pushing changes; merging the weekly "Dictionary changes" pull request |
| Write access to `SpeakNigeriaOrg/kaikki-yoruba` | Changing what the upstream data contains |
| SpeakNigeriaOrg organization settings | The setting that lets Actions open pull requests ([integrations.md](integrations.md)) |
| The Cloudflare Pages dashboard for yorubadict.com | Deploy logs; the cache setting that once overrode the repo ([L42](lessons.md#l42)) |
| A Wiktionary account with a bot password | Running `tools/wiktionary`. A personal account, not a bot account ([L37](lessons.md#l37)) |
| `ANTHROPIC_API_KEY` | Only for `tools/slugs/propose.py`'s Batches API route |
| `PSI_API_KEY` in `.env.local` | Only for the PageSpeed measuring script |

## Good first tasks

Small tasks, each in a different part of the system.

- [ ] **Remove the NUL character** on line 749 of `build/lib/relationships.mjs` ([revisions.md](revisions.md) #18). A one-character fix in the file that holds most of the meaning inference.
- [ ] **Make the stage labels in `build/normalize.mjs` match what runs** ([revisions.md](revisions.md) #25). Involves the build stages.
- [ ] **Speed up `test/app-boot.test.mjs`** ([testing.md](testing.md#possible-new-tests) #8). Involves the boot sequence in `app.js`.
- [ ] **Write anchor tests in `build/lib/relationships.test.mjs`** ([testing.md](testing.md#possible-new-tests) #5). Read the Primer's template section and lessons [L3](lessons.md#l3) and [L4](lessons.md#l4) first. Covers the anchor step of meaning resolution.
- [ ] **Follow a Monday "Dictionary changes" pull request** using the [runbook](runbook.md#sheet)'s first section. Shows how a Wiktionary edit reaches the site.
