# Testing

The dictionary depends on two repos, and they are tested very differently.

- **yorubadict** has 126 tests and a set of build floors. Coverage is highest in the areas that failed most recently: addresses, continuity and prerendering. The anchor logic, the Contribute queue and the Python code that writes to Wiktionary have no tests. The suite runs only in the Monday refresh, never on a push or a pull request.
- **kaikki-yoruba** has 52 fast unit tests, and nothing runs them. Its weekly workflow checks the file it downloads, then publishes whatever the normalizer produces. The first check on its output is yorubadict's build floors, which run after the release is already published to both consumers.

yorubadict was measured 2026-10-17 on `docs/architecture` (build-20 data); kaikki-yoruba on 2026-10-18 at `6b670c1`. Lessons are cited as L-numbers; see [lessons.md](lessons.md).

---

## The two repos side by side

| | yorubadict | kaikki-yoruba |
|---|---|---|
| Unit tests | 126 in 12 files (117 pass, 9 skip without `python3`) | 52 in 5 files, all pass |
| Run time | 53 s, almost all one file | Under 1 s of test time |
| Run on push or PR | No | No |
| Run before data ships | Yes: `npm test`, `check:search` and `check.py` gate the Monday data commit | No: the release workflow never runs `npm test` |
| Checks on its own output | Floors and size budgets in every build, including Cloudflare's | None. Only the downloaded extract and the dialect snapshot are checked |
| Real-data tests | Read the committed `public/data` (current) | Read a July 2026 snapshot in the yorubadict checkout next to it; pass without checking anything when it's absent |
| Who is told about a failure | The "Dictionary refresh needs you" issue | Nobody; a failed run publishes no release, and yorubadict sees no change ([integrations.md](integrations.md#kaikki)) |

---

## yorubadict

### What exists

`npm test` (Node's built-in runner) found **126 tests in 12 files: 117 passed, 9 skipped, 0 failed, in 53 s.** The 9 skips are `slug-ingest`, which needs `python3` on the PATH. Almost all of the 53 s is `app-boot` (see [Possible new tests](#possible-new-tests), item 8).

| Suite | Tests | Data | Guards | Lessons |
|---|---|---|---|---|
| `build/lib/address.test.mjs` | 36 | Fixtures | Folding, spelling groups, reserved routes, the word-from-definition rule | L12, L28, L30 |
| `build/lib/relationships.test.mjs` | 16 | Hand-built entries | Sense-level resolution, the tone/underdot fallback, the case guard, homograph scoring, reciprocals, back-links | L5, L9, L12, L13, L17, part of L8 |
| `test/continuity.test.mjs` | 7 | Fixtures | Rename matching: one-word edits, a sense added above, page splits, `notSameAs` | L25 |
| `test/slugs.test.mjs` | 11 | Temp ledger | Newcomers, drift, renames, departures, flood stop, deferred | L25–L27 |
| `test/changes-sheet.test.mjs` | 7 | Fixtures | The weekly sheet: `same as`, moves, contradictions, empty lines | L27, part of L29 |
| `test/prerender.test.mjs` | 19 | Temp dirs + the real shell | Pages, sitemap, `_redirects`, 404, the stale-page sweep, forwarding, `lang="yo"` | L30 |
| `test/page-render.test.mjs` | 6 | **Real data** | Hand-written pages render without data; their word links exist | L21, L43 |
| `test/app-boot.test.mjs` | 8 | Stub DOM + **real data** | Boot, hydration, legacy hash redirects, rooted URLs | L43, part of L45 |
| `test/service-worker.test.mjs` | 5 | Source scan | Cached files exist; the build stamp is never cached | L42 |
| `test/validation-report.test.mjs` | 2 | Fixtures | One report category (unnamed addresses) | — |
| `test/slug-ingest.test.mjs` | 9 | Real ledger, needs `python3` | `propose.py -ingest` refuses bad answers | L28 |
| `test/paint-budget.test.mjs` | 5 per profile | Real Chrome | The dictionary, search index and service worker wait for the paint | L45 |

Checks that aren't unit tests:

| Check | What it asserts | Runs |
|---|---|---|
| `npm run check:search` | 49 query assertions from `build/fixtures/search_agreement.json` (shared with the platform), plus 4 arithmetic invariants on the frozen corpus | Refresh only |
| `npm run check:drift` | Nothing. It shows what moved across 400 queries, for a person to read | By hand |
| `tools/slugs/check.py` | Ledger integrity: collisions, URL safety, shadowed pages, spelling agreement. Warns when retirements pass 1,500 | Refresh, and every edit to the weekly sheet |
| Build floors in `normalize.mjs` | Sense relations present, compressed size budgets, hand-written page links, usable building blocks; entry count ≥ 5,000 in `refresh.yml` | Every build, including Cloudflare's |

### Where they run

| | Push / PR | Monday refresh | Cloudflare deploy |
|---|---|---|---|
| `npm test` | **no** | yes, gates the data commit | no |
| `check:search` | **no** | yes | no |
| `check.py` | Only on the sheet PR | yes | no |
| Build floors | — | yes | yes |
| `test:paint` | no | no | no |

So a code change pushed on Tuesday deploys at once and is first tested the next Monday, against new data. A failure then looks like a data problem.

### Gaps

Lessons with **no** test or check behind them:

| Lesson | What could regress unnoticed | Code |
|---|---|---|
| L3 anchors win outright | `chosenBy: 'anchor'`, `anchorTied` within a POS split, anchors keyed on every spelling. `relationships.test.mjs` never mentions an anchor, though anchors are the only exact signal of meaning in the system | `relationships.mjs` |
| L4 dangling pointers | `agbẹjọro`'s three dangling ids stop being reported | `relationships.mjs`, `validator.mjs` |
| L6, L7, L10 matching, reachability, tiers D and X | The tier readers are told to trust. Every failure that shaped it is recorded (`Mọgbà`, `dàgbà`, `stripLead`, `ayékòótọ́`, `ológun`) and none is a test case | `wiktionary-tasks.mjs`: 535 lines, no test file |
| L2 toned references reach untoned pages | The queue drops back to 489 of 2,672 references | `wiktionary-tasks.mjs` |
| L14 loose matches carry doubt | The `ilé` ← `lè/le/lé` reciprocal printed as certain; the report's "easy wins" reading refusals | `relationships.mjs`, `entry-render.js`, `validator.mjs` (2 tests for about 16 categories) |
| L15 dialect guards | `dialectOf` links multiplying from 110 back toward 5,053 | `relationships.mjs` |
| L19 anchor pairing; outcome-based checks | `anchorsForMorphemes` misses after a template change | `relationships.mjs`, `validator.mjs` |
| L20 descendants; `rawGlosses` | English `dodo` resolving to Yorùbá; "transitive" searchable again | `relationships.mjs`, `search-index.mjs` |
| L21 the floors themselves | `assertSenseRelationsArePresent` and `assertShippedSizes` are never exercised. A refactor that disables one brings back the failure it was written for, with no error | `normalize.mjs` |
| L24 release fetch | Redirect parsing, retries | `loadEntries.mjs` |
| L29 the `published` gate | A rename stops creating its 301. `changes-sheet.test.mjs` covers a move on a published ledger. Untested: the same gate in `ledger.py` (`merge`), and the unpublished branch in either copy | `tools/slugs/lib/ledger.py`, `tools/slugs/lib/changes.mjs` |
| L31–L37 writing to Wiktionary | Everything: alignment gate, insertion position, two pointers on one template, worksheet keys, name rules, audit record | `tools/wiktionary/` has no tests. Each fix was checked by hand against the 114 queue pages |
| L42 served headers | The Cloudflare dashboard overriding `_headers` again | Outside the repo |
| L44, L46 font coverage | A font file that drops `ẹ`, `ọ` or the tone marks, or a split that puts a letter and its marks in different files | `style.css`, `public/fonts/` |

Modules with no test file: `wiktionary-tasks.mjs`, `search-index.mjs` and `english-relevance.js` (reached only through `check:search` on real data), `building-blocks.mjs`, `mentioned-words.mjs`, `loadEntries.mjs`, `entry-render.js` (reached only through prerender), and all Python under `tools/wiktionary`.

---

## kaikki-yoruba

### What exists

`npm test` (`node --test`) found **52 tests in 5 files, all passing, in about 0.4 s.**

| Suite | Tests | Data | Guards | Lessons |
|---|---|---|---|---|
| `src/lib/normalizer.test.mjs` | 20 | Hand-built records, `data/sample.jsonl` (16 records), and the sibling corpus (2 tests) | `canonicalForm` and its fallback; `etymologyTemplates`; morpheme extraction (bound vs free, `af`/`affix`/`prefix`, `{{reduplication}}` as one term, cross-language templates excluded, `analysis` grouping); sense-level relation lists; table text dropped; `deriveEntryId` | L16, L17, L19, L22 |
| `src/lib/dialectSynonyms.test.mjs` | 12 | Fixtures and the committed `data/dialect-synonyms.json` | The Lua subset parser; data pages and variety metadata; the whole snapshot parses (140 datasets); attaching datasets to homographs by gloss overlap | L15, L18 |
| `src/lib/relationDebris.test.mjs` | 10 | Fixtures, the snapshot, and the sibling corpus (1 test) | Table markers come from the metadata module; a list is dropped whole or kept whole; regressions from the old length and sentence heuristics | L18 |
| `src/lib/morphemeResolution.test.mjs` | 6 | Hand-built entries and the sibling corpus (1 test) | Exact-spelling candidates first; gloss-overlap tiebreak; bound morphemes never looked up; `usedInCompounds` synthesized and not duplicated | L8, L20 |
| `src/lib/parser.test.mjs` | 4 | Fixtures and `data/sample.jsonl` | JSONL parsing, blank lines, the line number of a bad line | — |

**The four corpus tests read a file from another repo.** They load `../yorubadict/data/dictionary-Yoruba.jsonl`, so they work only when yorubadict is checked out next to kaikki-yoruba. That file is a raw Kaikki extract committed to yorubadict in its first commit (2026-07-08) and never updated: 6,273 records, against 6,284 in Kaikki's current extract. yorubadict's README calls it "legacy/reference", and nothing in yorubadict reads it. Two consequences:

- When the file is absent, three of the four tests `return` early and are **reported as passing**. Only the `relationDebris` one is reported as skipped. A run without the sibling repo shows 52 passing tests, four of which checked nothing.
- The assertions are pinned to that snapshot (`entries.length === 6273`; 34 compounds using `mọ̀`). They test the July data, not what the weekly run will process.

### What guards a release

The weekly workflow (`.github/workflows/refresh.yml`, Monday 06:00 UTC) runs these steps in order:

| Step | Checks |
|---|---|
| Fetch the Kaikki extract | — |
| Sanity-check the extract | At least 5,000,000 bytes and 3,000 lines; the first record has `word` and `lang_code` |
| Refresh the dialect snapshot | — (`continue-on-error`; falls back to the committed snapshot) |
| Sanity-check the dialect snapshot | At least 100 data pages; the metadata module has `export.varieties` |
| Normalize | No assertions. Warnings are printed to the log |
| Publish the release | — |

`npm test` is not a step. Nothing checks the normalized output: an empty relation level, a renamed field or a broken morpheme extraction is published as `build-N` and fetched by both consumers. In yorubadict it is caught only if a floor covers it (L21), and by then the release is the latest one, which Cloudflare also deploys from.

The workflow has no other trigger than the schedule and a manual run, so a change merged to kaikki-yoruba's `main` is not tested or built until the next Monday.

### Gaps

| What could regress unnoticed | Code |
|---|---|
| The three spelling normalizations in `forms` (`exact`, `toneInsensitive`, `orthographyInsensitive`). Both consumers group homographs and match spellings on them (L12), and no test covers them | `src/lib/orthography.mjs` (63 lines, no test file) |
| The output contract: every field present even when empty. Tests check fields one at a time on small inputs; nothing checks a whole release | `src/normalize.mjs` (no test file) |
| Fetching the dialect modules from the Wiktionary API | `src/fetch-dialect-synonyms.mjs` (no test file) |
| Behaviour on current data. The corpus tests are pinned to a July snapshot from another repo and pass without it | the four corpus tests |

---

## Possible new tests

Ranked by the cost of the regression each would catch, cheapest first within a rank.

| # | Repo | Add | Catches | Effort |
|---|---|---|---|---|
| 1 | yorubadict | **A workflow running `npm test` and `check:search` on every push and PR**, against the committed `public/data` | Code regressions on the day they're made, not the next Monday | A 20-line workflow |
| 2 | kaikki-yoruba | **Run `npm test` before "Normalize", and add a push/PR workflow that runs it** | A broken normalizer published to both consumers at once | One step, and one short workflow |
| 3 | kaikki-yoruba | **Check the normalized output before "Publish"**: entry count above a floor, every field present, sense-level relation lists non-empty in total, morphemes extracted. The same floors yorubadict already asserts, moved to where the data is made | Bad output stopped before it becomes the latest release | A short script |
| 4 | kaikki-yoruba | **Make the corpus tests honest**: mark them `skip` when the file is absent, and read a fixture this repo owns (or the extract the workflow just fetched) instead of a sibling repo's July snapshot | 52 reported passes when 4 checked nothing; assertions about data nobody serves | Small |
| 5 | yorubadict | **Anchor cases in `relationships.test.mjs`**: an `{{etymid}}` + `idN` pair; one anchor over a verb and a preposition (`de` / `Kọlade`); an anchor on page `odo` named from `odò`; a dangling pointer (`agbẹjọro`) | L3, L4: the only exact answer in the system | Fixtures like the existing 16 |
| 6 | yorubadict | **`wiktionary-tasks.test.mjs`** with each recorded failure as a case: `Mọgbà` "I" vs "alternative"; `dàgbà` "to become" vs "to become opaque"; `pakà` "to thresh" as a non-first alternative; `ayékòótọ́` → tier S; `ìbọ̀sẹ̀` → tier D; `ológun` → tier X; `kọ́` references reaching page `kọ` | L2, L6, L7, L10, and the tier readers are told to trust | One file of small cases |
| 7 | yorubadict | **Offline tests for `tools/wiktionary/lib`** from saved wikitext (`kọ`, `a`, `káràkátà`, `iro`, `sun`, `eye`): split and reassemble byte-for-byte; a name lands as the first line of its etymology; two pointers on one template; worksheet keys; `validate_name` refuses apostrophes and senseid clashes; the alignment gate refuses a page renumbered by one | L31–L37: the code that edits a shared site | `unittest`, stdlib only |
| 8 | yorubadict | **Make `app-boot` fast.** Stub `PerformanceObserver` to emit a largest-contentful-paint entry, so `afterPaint()` doesn't wait out its 5 s fallback in four tests (about 21 s). Then clear or stub the 30 s search-episode timer (`ABANDON_MS` in `app.js`), which keeps the process open after the last test (about 30 s) | `npm test` goes from 53 s to a few seconds, fast enough to run on every change | Small change to the test harness |
| 9 | kaikki-yoruba | **Tests for `orthography.mjs`**: tone marks stored as combining characters, underdots, capitals, and the three folds of words like `ilẹ̀` | A change in how `forms` is computed, which both consumers group and match on | One small file |
| 10 | yorubadict | **The floors fail when they should**: zero sense relations throws; over-budget throws | L21: these features once shipped empty with no error | Export two functions, two tests |
| 11 | yorubadict | **The `ilé` case end to end**: a tone-matched derived item gives a reciprocal carrying `matchedBy`, filed under "Possibly derived from" and rendered with "?" | L14 | Fixture + `entry-render` assertion |
| 12 | yorubadict | **Find Python as `python3`, `python` or `py`**, and fail loudly in CI when it's missing | 9 tests skipped on Windows with no message | A few lines |
| 13 | yorubadict | **A served-headers check**: fetch `/app.js` and a font from yorubadict.com and compare `Cache-Control` with `_headers` | L42: a dashboard setting nothing in the repo can see | A scheduled script |
| 14 | yorubadict | **Font coverage**: every code point in shipped headwords is in the Noto Serif file, and every IPA code point in IPA Mono | L44 | Was done by hand in `156fcd3` |
| 15 | yorubadict | **A contract check on the fetched release**: field presence and types (`etymologyNumber` string or null, sense relation arrays), run at load | Upstream shape changes, named before they become wrong output | Generalizes the floors; the consumer-side half of item 3 |

Items 1, 2, 3 and 8 change how much the other tests are worth, so they come first.

---

## Where it's unclear what to test

These are open questions, not tasks. Each needs a decision before tests can be written for it.

**1. Real data or fixtures?** Some tests read the real dictionary (`page-render` links, `app-boot` on `gbà`, all of `check:search`). They catch real regressions, but they can fail because Wiktionary changed, not the code, and then they block the refresh. Fixtures are stable, but they encode what we *believe* the source looks like, and that belief has been wrong several times: sense-level lists, `{{reduplication}}`'s shape, where Derived terms land (L17). The question is which assertions are about our code (hermetic, in `npm test`, block a push) and which are about the world (real data, run in the refresh, and a failure means "look" rather than "bug"). Today yorubadict mixes the two in one run that gates the data commit, and kaikki-yoruba's corpus tests use real data that is three months old.

**2. Which repo checks the contract between them?** kaikki-yoruba's `entries.json` is described as a contract, but only the consumer checks it, and only after publication. Checks at the producer stop a bad release; checks at each consumer also catch a consumer that misreads a good one. Duplicating the floors in both places costs little, but they then have to be kept in step.

**3. There is no ground truth for meaning.** For G1 and G2 (which meaning, which entry) the right answer is unknown except where an anchor exists. Tests can check behaviour on constructed cases, and invariants such as "a tie settles nothing" and "a guess is never filed as settled". They can't check that the dictionary is right. The 253 parts settled by an anchor are a labelled set: hide each anchor, run the heuristics, and compare. That would measure how often meaning-matching and back-links agree with a person. But it is an evaluation, not a pass/fail test, and any threshold would be arbitrary.

**4. Ranking quality is a judgement.** `check:search` pins about 50 queries. `check:drift` shows every movement but needs a person to read it. The fixture itself says first place for "house" is arguable. Which queries become assertions, and which are allowed to move, is a policy question.

**5. Counts change every week.** The commits measure everything (482 references recovered, 86 wrong matches, 1,161 homographs), but asserting any of those breaks weekly. Floors catch only zero. A bound in between ("unresolved references within 20% of last week") would have fired falsely when sense-level lists tripled the count, which was the correct outcome.

**6. Upstream behaviour we don't own.** wiktextract's record unit, its id hash and where it files relation lists; kaikki.org's URL; Wiktionary's layout for very large pages. A contract test against those fails when *they* change. That is what we need to know, but it isn't our bug, and it needs a different owner and alarm from a unit test.

**7. Side effects on a shared site.** The Wiktionary tools can't be tested against Wiktionary. Offline fixtures capture the page shapes we've already met, `-simulate` is manual, and AbuseFilter's rate rule isn't public. Tests here prevent known regressions. They can't show the tool is safe on a page shape it hasn't seen, which is why a person still confirms each save (L31).

**8. Noisy performance metrics.** PageSpeed ranged 86 to 96 on one page, and Lighthouse doesn't throttle localhost. `paint-budget` asserts *ordering* (the download starts after the paint), not a score. Whether a score should ever gate anything is undecided.

**9. Wording for people.** Whether the weekly sheet, the Contribute guidance or a doubt badge is understandable can't be tested. Whether the sheet's "merging will do exactly this" is *true* can, and it is: `changes.yml` dry-runs it on every edit.

Settle questions 1 and 2 first. They decide where every test above goes, and whether a change in Wiktionary should ever be able to stop a deploy.
