# Candidate revisions

Candidate changes that would make the code more stable and easier to read, ranked by how much each protects. Every item comes from something measured or read while writing these docs. Nothing here is decided. Each row is a proposal with its evidence.

Two findings are urgent:

- **`entries.json` is at 929 of its 950 KB compressed budget** (build-20). The build fails when it crosses.
- **A literal NUL character on line 749 of `relationships.mjs`**, used as a string separator, makes `grep` and `file` treat the file as binary, so searches skip it without saying so.

Lessons are cited as L-numbers ([lessons.md](lessons.md)); tests as in [testing.md](testing.md).

## Stability

### Fix soon

| # | Revision | Why | Effort |
|---|---|---|---|
| 1 | **Deal with the size budget before it fails a refresh.** Raise `MAX_BROTLI_KB` with a written reason, or trim (`usedInCompounds`/`possiblyUsedIn` repeat `text` and `provenance` on every row). Warn at 90% | At 98%; a few weeks of upstream growth could fail the build (L21) | Small |
| 2 | **Run `npm test` and `check:search` on every push and PR** | Code ships on push and is first tested the next Monday, against new data | 20-line workflow |
| 3 | **Gate kaikki-yoruba's release on its 52 tests and on checks of its output** (entry count, every field present, sense relations non-empty) | Both consumers trust the release. Its workflow checks the downloaded file but never runs the tests or checks what the normalizer produced | One step and a short script |
| 34 | **Make kaikki-yoruba's corpus tests report a skip, and give them a fixture the repo owns** | Four tests read a July 2026 snapshot from the yorubadict checkout next to it. Without it, three return early and count as passes | Small |
| 4 | **Deploy from the release the repo was last refreshed with, not "latest".** Commit the tag (e.g. in `version.json`); fetch `/releases/download/<tag>/` | Cloudflare can build from data the ledger and tests never saw (ADR-9, L23); deploys become reproducible | Small |
| 5 | **Staleness alarm**: open the issue when the release tag hasn't changed in two refreshes | A stopped upstream looks like a quiet week | Small |
| 6 | **Find the kaikki.org replacement URL now** | The current one is marked deprecated | Research |

### Close known holes

| # | Revision | Why | Effort |
|---|---|---|---|
| 7 | **Carry `senseid` through kaikki-yoruba**, or delete the dead branch in `buildAnchorTable`. If carried, strip the `yo:` prefix it has inside Kaikki's sense ids | Code reads a field that never arrives ([data-model.md](data-model.md#dropped-on-the-way)) | Small |
| 8 | **One "advertised" predicate** for sitemap membership, used by `slugs.mjs` and prerender | `provisional` without `deferred` is listed today; newcomers and `deferred` are not | Small |
| 9 | **One "settled" definition**: export the `chosenBy` order and the settled set; use it in `relationships.mjs` and `entry-render.js` | L9 happened because `attributeUsedIn` kept its own list | Small |
| 10 | **Write the address ledger in one language** | Both `ledger.py` (`merge`) and `changes.mjs` write it, and each implements the `published` gate (L29) separately. `ledger.py` also skips the retirement for provisional records; `changes.mjs` doesn't | Medium |
| 11 | **Check the release's shape at load**: field presence and types | Upstream changes fail with a named field, not as wrong output; generalizes the floors | Small |
| 12 | **Pin `pywikibot` exactly** (today `>=11.6.0`) | The tools rely on internals: `userPut`'s diff, the `'@'` login test (L37) | Trivial |
| 13 | **One Node version** | CI runs 24, Cloudflare 22, `package.json` says ≥18 | Trivial |
| 29 | **Repair the offline sample build**: skip the flood check (or use an empty ledger) when building from a local file, then add a smoke test that runs it | `npm run build -- data/sample.entries.json` stops with "6267 addresses lost their entry": 16 entries against a 6,283-record ledger look like a flood. The README's quick start still recommends it. Found while writing getting-started.md | Small |
| 31 | **Read sense-level derived-terms lists in tier D** | `wiktionary-tasks.mjs` (around line 269) reads only the record-level `derivedTerms`. At build-20, entries carry 2,638 record-level derived-term items and 2,811 sense-level ones (L17), so tier D doesn't see about half | Small |

### Tests worth adding

| # | Revision | Why | Effort |
|---|---|---|---|
| 14 | **Anchor tests and `wiktionary-tasks` tests**, from the failures in the commit history | L3, L6, L7, L10 have none | One file each |
| 15 | **Offline tests for `tools/wiktionary/lib`** | The only code that edits a shared site (L31–L37) | `unittest` |
| 16 | **A fast `app-boot`**: stub the paint event (about 21 s) and clear the 30 s `ABANDON_MS` search timer in `app.js` that keeps the process open (about 30 s). Also Python detection that doesn't skip silently | Fast enough to run on every change | Small |
| 17 | **Scheduled served-headers check** (L42) and **font coverage assertion** (L44) | Neither failure was visible from the repo | Small |

## Interpretability

| # | Revision | Why | Effort |
|---|---|---|---|
| 18 | **Replace the literal NUL in `relationships.mjs:749` with `'\u0000'`** | `grep` and `file` treat the file as binary today | One character |
| 19 | **Cite lesson numbers where each rule lives** (about 15 sites, e.g. `// L13` at `candidatesFor`), then shorten the long history comments to the rule plus the number | The history is kept once, in lessons.md, and code comments stop diverging from it | Small |
| 20 | **Split `relationships.mjs` (949 lines) along the meaning cascade**: alias tiers · anchors and confidence · reciprocals · attribution · dialect | Each piece maps to one gap (G1, G2, G6) | Medium; after tests exist |
| 21 | **One accessor per identity concept**: `pageOf(entry)`, `writtenOf(entry)`; lint direct `.headword` use | `headword` is a page title, and code keeps reading it as the word (L2, L7) | Small |
| 22 | **One doubt vocabulary**: map `inferenceMethod`/`confidence`, `matchedBy`, `resolution.method`, `chosenBy`, `usedInCompounds[].confidence` and the report's `confidence` onto one documented scale | Six names for "how sure are we" | Medium |
| 23 | **JSDoc `@typedef`s for the entry shape at each layer** | The data-model crosswalk as types an editor shows inline; no dependencies | Medium |
| 24 | **Collect the tunable numbers** (continuity's 0.7/0.3/0.8, search weights, flood limit, size budgets) into one module, each with the measurement that set it and whether `check:drift` must run | They are scattered, and changing one moves results with no error | Small |
| 25 | **Make `normalize.mjs`'s stage labels match what runs** | Addresses attach under "[3/5] Building validation report", and CI logs are what people read | Trivial |
| 26 | **Share orthography the way ranking is shared**: a classic script loaded by browser and Node | Removes the deliberate copy in `app.js` and its "change both" rule (L12, L41) | Small |
| 27 | **Trim the 1,350-line README** to product and quick start, pointing into `docs/` | Most of its implementation sections now exist here, organized | Small |
| 28 | **Fix kaikki-yoruba's stale README "open items"** | It still says yorubadict isn't integrated | Trivial |
| 30 | **Rename or fix `resolvedByAnchorToday`** in `wiktionary-tasks.mjs` (line 531) | It reports the number of keys in the anchor table, not the number of references an anchor resolved | Trivial |
| 32 | **Correct the throttle description** in `tools/wiktionary/README.md` (line 245: `put_throttle = 60`, "a minute between saves") and in the comment above the setting in `user-config.py.example` ("Sixty seconds between saves") | The setting itself is 40. The docs here say 40 | Trivial |
| 33 | **Share `_fold_word`** | The word fold is copied in `propose.py`, `review.py` and `seed.py`, separately from `address.mjs` (L28) | Small |

## Suggested order

1. **This week: 1, 2, 18, 3.** Each is small, and the first three protect against a failure that is close or would go unnoticed.
2. **Next: 4, 9, 19.** They change how the rest are built and read.
3. **Then the tests (14–17)**, so the code they cover can change safely.
4. **Last: the splits and types (20–23)**, once tests exist for the code they move.
