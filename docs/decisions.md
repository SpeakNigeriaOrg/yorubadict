# Decisions

Architecture decision records: the choices that shape this codebase, what each was chosen over, and what it costs. A decision differs from a lesson. A [lesson](lessons.md) records a fact about the data or its sources that caused a failure here. A decision is a choice among options that could each have worked. Most decisions below cite the lessons behind them.

To add one, append `ADR-<next number>` in the same format. To reverse one, mark it **Superseded by ADR-n** and leave it in place.

| # | Decision | Date |
|---|---|---|
| [1](#adr-1) | Build on Kaikki through kaikki-yoruba, not on wikitext. **Superseded by [14](#adr-14)** | 2026-07 |
| [2](#adr-2) | A static site with the whole dictionary in the browser | 2026-07 |
| [3](#adr-3) | One entry per Kaikki record; homographs stay separate | 2026-07 |
| [4](#adr-4) | Keep everything, and show where each value came from | 2026-07 → |
| [5](#adr-5) | Parsing upstream; resolution in each consumer | 2026-07 |
| [6](#adr-6) | Meaning is decided by a fixed order of methods, and a guess is never filed as settled | 2026-08 |
| [7](#adr-7) | Nothing writes to Wiktionary without a person | 2026-08-03 |
| [8](#adr-8) | `/yo/<spelling>/<word>` addresses from a committed ledger | 2026-08-28 |
| [9](#adr-9) | Prerender at deploy time, not in git | 2026-08-28 |
| [10](#adr-10) | The refresh doesn't stop for an address; one weekly PR settles them | 2026-09-26 |
| [11](#adr-11) | Fetch releases by redirect, with no credential | 2026-09-09 |
| [12](#adr-12) | Revalidate everything that isn't fingerprinted | 2026-08-03 |
| [13](#adr-13) | Per-gloss BM25 with whole-string Yorùbá tiers first, in one shared file | 2026-08-06 |
| [14](#adr-14) | Run wiktextract ourselves, every week | 2026-12-29 |

---

<a id="adr-1"></a>
## ADR-1. Build on Kaikki through kaikki-yoruba, not on wikitext

**Superseded by [ADR-14](#adr-14).**

**Context.** Wiktionary's Yorùbá data records how words are built from other words, in more detail than any other open source we know of. Reading it means parsing wikitext, templates and Lua modules.

**Decision.** Use kaikki.org's wiktextract output, normalized by our own kaikki-yoruba into a stable format.

**Rejected.**

- Parsing the dump ourselves: a large problem that wiktextract already solves.
- Querying the Wiktionary API at build time: slow, rate-limited, and the same parsing problem.

**Consequences.**

- At least a week's delay.
- wiktextract's structural choices become ours: the record unit ([L16](lessons.md#l16)), where relation lists land ([L17](lessons.md#l17)), flattened tables ([L18](lessons.md#l18)).
- Where Kaikki's copy can't be repaired, we read the source instead (dialect modules).
- The fetch URL is marked deprecated ([integrations](integrations.md#kaikki)).

<a id="adr-2"></a>
## ADR-2. A static site with the whole dictionary in the browser

**Context.** A free dictionary run by a nonprofit, used on phones and often on slow connections.

**Decision.** No backend and no database. The browser downloads `entries.json` and `search-index.json` once and does search, ranking and rendering locally. Prerendered pages make the first paint independent of that download.

**Rejected.** Server-side search, which needs hosting and secrets, adds privacy exposure, and doesn't work offline.

**Consequences.**

- About 1.5 MB brotli on first load (build-20), so compressed-size budgets fail the build when exceeded ([L21](lessons.md#l21)).
- Searches don't leave the device, so the site collects no search data.
- After one visit, entry pages work offline.
- Code and data must ship as a matched pair ([L42](lessons.md#l42)).

<a id="adr-3"></a>
## ADR-3. One entry per Kaikki record; homographs stay separate

**Context.** Wiktionary splits a page into etymology sections. `dá` "to create" and `dá` "to hit" are no more one word than English *bank* and *bank*.

**Decision.** One entry per Kaikki record, keyed on Kaikki's first-sense id within a build. Entries sharing an exact spelling list each other ("Other entries with this spelling").

**Rejected.** Merging by spelling, which would present `gbà` and `gbá` as one word ([L12](lessons.md#l12)).

**Consequences.**

- Every reference must be resolved to one of several entries ([ADR-6](#adr-6)).
- The internal id changes across builds, so public identity needs its own mechanism ([ADR-8](#adr-8), [L25](lessons.md#l25)).
- An anchor can name several records ([L3](lessons.md#l3)).

<a id="adr-4"></a>
## ADR-4. Keep everything, and show where each value came from

**Context.** Much of what the dictionary displays is inferred: canonical spellings, reverse links, which meaning a part refers to.

**Decision.**

- Every inferred value records how it was found (`inferenceMethod`, `confidence`, `matchedBy`, `chosenBy`, `resolution.method`).
- Unresolved references are kept, shown as dashed pills, and reported.
- The page shows the source: ↺ for synthesized links, badges for doubt, "Possibly…" headings for guesses, and a public quality panel.

**Rejected.**

- Dropping what can't be resolved: it hides the gap from the people who could fill it.
- Presenting the best guess as fact: it then looks like a fact to every reader, including tools that read `llms.txt`.

**Consequences.** More UI states, and doubt has to be carried through every stage that touches a value ([L14](lessons.md#l14), [L9](lessons.md#l9)).

<a id="adr-5"></a>
## ADR-5. Parsing upstream; resolution in each consumer

**Context.** The student-dictionary tools had their own extractors with the same bugs, while yorubadict's had been fixed.

**Decision.** kaikki-yoruba owns parsing, normalization, morpheme extraction and resolution, and the dialect import, and publishes a release. Each consumer owns resolving the other relation types, synthesis, validation and presentation.

**Rejected.**

- Keeping separate parsers, which duplicates bugs.
- Moving all resolution upstream: the other relation types are handled differently by each consumer.

**Consequences.**

- A feature isn't live until a release carries it ([L21](lessons.md#l21)).
- Upstream drops fields this repo might want ([data-model](data-model.md#dropped-on-the-way)).
- Facts that depend on template structure (`analysis`) must come from upstream ([L22](lessons.md#l22)).

<a id="adr-6"></a>
## ADR-6. Meaning is decided by a fixed order of methods, and a guess is never filed as settled

**Context.** A compound names a spelling, and several entries usually share it ([G1](data-model.md#the-gaps)).

**Decision.** For each part, in order:

1. An `{{etymid}}` anchor.
2. The recorded meaning, matched only on words that distinguish the candidates.
3. A back-link that names exactly one candidate.
4. Otherwise a tie or no meaning: the compound is listed under every candidate, as "Possibly used in", with a badge.

Each step outranks the ones below it and doesn't reopen what an earlier step settled ([L3](lessons.md#l3), [L5](lessons.md#l5), [L8](lessons.md#l8), [L9](lessons.md#l9)).

**Rejected.**

- Always taking the first candidate: `pàdé` came out as built from "to kill".
- Gloss overlap as the deciding test: ties read as matches.
- Filing under the best guess: the word appears under the wrong meaning and disappears from the right one ([L8](lessons.md#l8)).

**Consequences.** Two "Used in" lists. The uncertainty is visible, and it shrinks only as Wiktionary gains anchors ([ADR-7](#adr-7)).

<a id="adr-7"></a>
## ADR-7. Nothing writes to Wiktionary without a person

**Context.** The only way to remove the guessing in [ADR-6](#adr-6) is to add anchors on Wiktionary, which other projects also use.

**Decision.**

- `/contribute` publishes edits as text.
- `tools/wiktionary` makes them page by page, under a personal account with a bot password. It shows each diff in context, saves only on confirmation, waits 40 s between saves (`put_throttle` in the example config), and stops on the first refusal.

**Rejected.**

- A bot account, or automatic submission: wrong edits at scale would damage the source.
- Typing every edit by hand: slow, and error-prone in other ways.

**Consequences.** Progress at the pace a person can review, and a committed audit trail (`records/`). See [L31](lessons.md#l31)–[L37](lessons.md#l37).

<a id="adr-8"></a>
## ADR-8. `/yo/<spelling>/<word>` addresses from a committed ledger

**Context.** Hash routes (`#/entry/<id>`) made all 6,273 words one URL to a crawler.

**Decision.**

- Path addresses: one reserved segment, the toneless spelling, then one English word that is unique within the spelling.
- The word is recorded in `data/url-slugs.json`, chosen by a person, an `{{etymid}}`, a model, or a rule from the first definition, and **never derived during the build**.
- Old hash links are redirected in the page, indefinitely.

**Rejected.**

- `/<spelling>/<word>`: uses up the site's root.
- `/yo/<spelling>-<word>`: hyphens make it ambiguous.
- Ids in URLs: they change on ordinary edits.
- Deriving the word on each build: rewording upstream would move pages ([L26](lessons.md#l26), [L30](lessons.md#l30)).

**Consequences.** A ledger to maintain, a continuity matcher ([L25](lessons.md#l25)), and a weekly step for a person ([ADR-10](#adr-10)).

<a id="adr-9"></a>
## ADR-9. Prerender at deploy time, not in git

**Context.** About 7,100 HTML pages for the sitemap, plus about 3,500 forwarding pages, are needed for crawlers and for first paint.

**Decision.** Cloudflare Pages runs `npm run build` on deploy, and the pages are gitignored.

**Rejected.** Committing the pages: thousands of changed files every week and a repo that keeps growing.

**Consequences.**

- Every deploy depends on fetching the release from GitHub.
- The deployed site can be built from a newer release than the committed data ([context](context-and-data-flow.md#system-context)).
- To remove the dependency: commit the pages and set the build command to none.

<a id="adr-10"></a>
## ADR-10. The refresh doesn't stop for an address; one weekly PR settles them

**Context.** A build that refused unknown ids took the site down for one new word. Later, refreshes stopped for two weeks without anyone noticing.

**Decision.**

- Every unsettled change is served in a safe form (provisional, 302, or the old spelling) and listed on one sheet, grouped by spelling, in a "Dictionary changes" PR.
- Merging is the sign-off.
- Only a flood (more than `max(25, 2%)` unsettled addresses) or a contradiction in the ledger stops the build.

**Rejected.**

- Failing the build.
- Separate tools per kind of change: a word that left and a word that arrived with the same spelling are usually one word, and that is only visible side by side.
- Terminal-only scripts.

**Consequences.** Every state needs a safe way to serve it ([entry-identity](entry-identity.md)), and a person must merge a PR most weeks. See [L27](lessons.md#l27).

<a id="adr-11"></a>
## ADR-11. Fetch releases by redirect, with no credential

**Context.** GitHub's API rate limit is shared per IP across Cloudflare's build fleet.

**Decision.** `/releases/latest/download/<asset>`, with the tag read from the redirect.

**Rejected.** A token: owned by a person, not visible in the repo, and it expires without warning ([L24](lessons.md#l24)).

**Consequences.** None known. A 5xx response is retried, up to three attempts in all.

<a id="adr-12"></a>
## ADR-12. Revalidate everything that isn't fingerprinted

**Context.** `app.js` and `entries.json` keep the same names forever and must match each other.

**Decision.** `max-age=0, must-revalidate`, except `/fonts/*` (content-hashed names, `immutable`). The service worker's cache is named after the build stamp.

**Rejected.** A longer `max-age` without fingerprints, which keeps a bad deploy cached longer.

**Consequences.**

- About one extra round trip on a warm cache.
- A Cloudflare dashboard setting must not override it ([L42](lessons.md#l42)).
- To cache longer: fingerprint the files first, then cache them indefinitely.

<a id="adr-13"></a>
## ADR-13. Per-gloss BM25 with whole-string Yorùbá tiers first, in one shared file

**Context.** Search runs Yorùbá and English together in one result list.

**Decision.**

- Whole-string Yorùbá matches (exact, tone-insensitive, orthography-insensitive) and dialect matches rank first.
- Prefix, synonym and phrase-word matches and English results are ranked together by score.
- English documents are per gloss, and an entry scores as its best one.
- The ranking is in `public/english-relevance.js`, loaded unchanged by the browser and by the checkers.

**Rejected.**

- One document per entry: entries with many senses rank lower ([L38](lessons.md#l38)).
- Bonuses keyed on the address word ([L40](lessons.md#l40)).
- Scoring whole-string Yorùbá matches with the rest: replaces a Yorùbá answer with an English one.

**Consequences.** Every ranking change is measured over 400+ queries with `check:drift` and checked against the fixture shared with the platform ([L39](lessons.md#l39), [L41](lessons.md#l41)).

<a id="adr-14"></a>
## ADR-14. Run wiktextract ourselves, every week

**Context.** kaikki.org has no schedule. Its English data stood still at the October 1, 2026 snapshot for two months. Every weekly refresh here succeeded, and nothing said that no edit was arriving.

**Decision.** kaikki-yoruba downloads Wiktionary's monthly dump and the daily change files since, and runs the same software, wiktextract, on the Yorùbá sections. It runs in GitHub Actions on the same Monday schedule.

**Rejected.**

- Waiting for Kaikki, or for a new address for its file: the same problem, with no one to ask.
- Fetching live pages through the API: about 5,000 pages and the templates behind them, rate-limited, against files made for bulk use.
- Writing our own parser: still the large problem ADR-1 declined. Only the running of it moved.

**Consequences.**

- Edits arrive the Monday after they are made, if made before noon UTC on the Sunday.
- We choose when wiktextract changes. Its version is pinned in kaikki-yoruba.
- Reading the wikitext ourselves shows which entry a dialect table belongs to, which edit an entry was read from, and whether an entry that changed id is the same word. kaikki-yoruba now carries ids through an edit, so most weeks the matcher in `continuity.mjs` has nothing to do. It stays for what the stricter rule there leaves open.
- An unchanged id no longer means unchanged definitions, so the build checks every changed entry's address word (`wordsThatStoppedFitting`).
- If Wikimedia changes its dump files, the run fails and opens an issue in kaikki-yoruba.
