# Decisions

Architecture decision records: the choices that shape this codebase, what each
was chosen over, and what it costs. A decision is different from a lesson. A
[lesson](lessons.md) is a fact about the data or the world that bit us. A
decision is a choice among options that could each have worked. Most decisions
below cite the lessons that forced or justified them.

To add one, append `ADR-<next number>` in the same shape. To reverse one, mark it
**Superseded by ADR-n** and leave it in place.

| # | Decision | Date |
|---|---|---|
| [1](#adr-1) | Build on Kaikki through kaikki-yoruba, not on wikitext | 2026-07 |
| [2](#adr-2) | A static site with the whole dictionary in the browser | 2026-07 |
| [3](#adr-3) | One entry per Kaikki record; homographs stay separate | 2026-07 |
| [4](#adr-4) | Supplement, never discard, and show the provenance | 2026-07 → |
| [5](#adr-5) | Parsing upstream; resolution in each consumer | 2026-07 |
| [6](#adr-6) | Meaning is decided by a fixed cascade, and a guess is never filed as a fact | 2026-08 |
| [7](#adr-7) | Nothing writes to Wiktionary without a person | 2026-08-03 |
| [8](#adr-8) | `/yo/<spelling>/<word>` addresses from a committed ledger | 2026-08-28 |
| [9](#adr-9) | Prerender at deploy time, not in git | 2026-08-28 |
| [10](#adr-10) | The refresh never stops for an address; one weekly PR settles them | 2026-09-26 |
| [11](#adr-11) | Fetch releases by redirect, with no credential | 2026-09-09 |
| [12](#adr-12) | Revalidate everything that isn't fingerprinted | 2026-08-03 |
| [13](#adr-13) | Per-gloss BM25 with hard Yorùbá tiers, in one shared file | 2026-08-06 |

---

<a id="adr-1"></a>
## ADR-1. Build on Kaikki through kaikki-yoruba, not on wikitext

**Context.** Wiktionary's Yorùbá data is the best available source for how words
are built from words. Reading it means parsing wikitext, templates and Lua
modules.

**Decision.** Consume kaikki.org's wiktextract output, normalized by our own
kaikki-yoruba into a stable contract.

**Rejected.**
- Parsing the dump ourselves: a large, solved problem.
- Querying the Wiktionary API at build time: slow, rate-limited, and it
  re-solves the same problem.

**Consequences.**
- At least a week's lag.
- wiktextract's structural choices become ours: the record unit
  ([L16](lessons.md#l16)), where relation lists land ([L17](lessons.md#l17)),
  flattened tables ([L18](lessons.md#l18)).
- Where Kaikki's copy is unrecoverable, we go to the source anyway (dialect
  modules).
- The fetch URL is marked deprecated ([integrations](integrations.md#kaikki)).

<a id="adr-2"></a>
## ADR-2. A static site with the whole dictionary in the browser

**Context.** A free dictionary run by a nonprofit, used on phones and often on
weak connections.

**Decision.** No backend and no database. The browser downloads
`entries.json` and `search-index.json` once and does search, ranking and
rendering locally. Prerendered pages make the first paint independent of that
download.

**Rejected.** Server-side search, which brings hosting, secrets, a privacy
surface, and no offline use.

**Consequences.**
- About 1.4 MB brotli on first load, so compressed-size budgets fail the build
  ([L21](lessons.md#l21)).
- Searches never leave the device. "Collects nothing" is true by construction.
- One visit makes every word work offline.
- Code and data must ship as a matched pair ([L42](lessons.md#l42)).

<a id="adr-3"></a>
## ADR-3. One entry per Kaikki record; homographs stay separate

**Context.** Wiktionary splits a page into etymology sections. `dá` "to create"
and `dá` "to hit" are no more one word than English *bank* and *bank*.

**Decision.** One entry per Kaikki record, keyed on Kaikki's first-sense id
inside a build. Entries sharing an exact spelling list each other ("Other
entries with this spelling").

**Rejected.** Merging by spelling, which teaches that `gbà` and `gbá` are one
word ([L12](lessons.md#l12)).

**Consequences.**
- Every reference must be resolved to one of several entries ([ADR-6](#adr-6)).
- The internal id is fragile across builds, so public identity needs its own
  mechanism ([ADR-8](#adr-8), [L25](lessons.md#l25)).
- An anchor can name several records ([L3](lessons.md#l3)).

<a id="adr-4"></a>
## ADR-4. Supplement, never discard, and show the provenance

**Context.** Much of what the dictionary displays is inferred: canonical
spellings, reverse links, which meaning a part refers to.

**Decision.**
- Every inferred value records how it was found (`inferenceMethod`,
  `confidence`, `matchedBy`, `chosenBy`, `resolution.method`).
- Unresolved references are kept, shown as dashed pills, and reported.
- The reader sees the provenance: ↺ for synthesized links, badges for doubt,
  "Possibly…" headings for guesses, and a public quality panel.

**Rejected.**
- Dropping what can't be resolved: it hides the gap from the people who could
  fill it.
- Presenting the best guess as fact: it becomes a fact in everyone's copy,
  including `llms.txt` readers.

**Consequences.** More UI states, and doubt has to travel through every stage
that touches a value ([L14](lessons.md#l14), [L9](lessons.md#l9)).

<a id="adr-5"></a>
## ADR-5. Parsing upstream; resolution in each consumer

**Context.** yorubadict and the student-dictionary platform had separate parsers
with the same bugs.

**Decision.** kaikki-yoruba owns parsing, normalization, morpheme extraction and
resolution, and the dialect import, and publishes a release. Each consumer owns
resolving the other relation types, synthesis, validation and presentation.

**Rejected.**
- Keeping separate parsers, which duplicates bugs.
- Moving all resolution upstream: the other relation types are shaped by each
  consumer.

**Consequences.**
- A feature isn't live until a release carries it ([L21](lessons.md#l21)).
- Upstream drops fields this repo might want ([data-model](data-model.md#dropped-on-the-way)).
- Template-shaped facts (`analysis`) must come from upstream ([L22](lessons.md#l22)).

<a id="adr-6"></a>
## ADR-6. Meaning is decided by a fixed cascade, and a guess is never filed as a fact

**Context.** A compound names a spelling. Several entries usually share it
([G1](data-model.md#the-gaps)).

**Decision.** For each part, in order:

1. An `{{etymid}}` anchor.
2. The recorded meaning, matched only on words that discriminate.
3. A back-link that names exactly one candidate.
4. Otherwise a tie or no meaning: the compound is listed under every candidate,
   as "Possibly used in", with a badge.

Each step outranks the ones below it and never reopens what an earlier step
settled ([L3](lessons.md#l3), [L5](lessons.md#l5), [L8](lessons.md#l8),
[L9](lessons.md#l9)).

**Rejected.**
- Always taking the first candidate: `pàdé` came out built from "to kill".
- Gloss overlap as a decider: ties read as matches.
- Filing under the best guess: two harms at once ([L8](lessons.md#l8)).

**Consequences.** Two "Used in" lists. The doubt is visible, and it shrinks only
as Wiktionary gains anchors ([ADR-7](#adr-7)).

<a id="adr-7"></a>
## ADR-7. Nothing writes to Wiktionary without a person

**Context.** The only way to remove the guessing in [ADR-6](#adr-6) is to add
anchors on Wiktionary, which is a shared resource.

**Decision.**
- `/contribute` publishes edits as text.
- `tools/wiktionary` makes them one page at a time, under a personal account
  with a bot password. It shows each diff in context, saves only on
  confirmation, waits 60 s between saves, and stops on the first refusal.

**Rejected.**
- A bot account, or automated submission: a wrong edit at scale damages the
  source.
- Hand-typing every edit: slow, and error-prone in its own way.

**Consequences.** Progress at a person's pace, and a committed audit trail
(`records/`). See [L31](lessons.md#l31)–[L37](lessons.md#l37).

<a id="adr-8"></a>
## ADR-8. `/yo/<spelling>/<word>` addresses from a committed ledger

**Context.** Hash routes (`#/entry/<id>`) made all 6,273 words one URL to a
crawler.

**Decision.**
- Path addresses: one reserved segment, the toneless spelling, then one English
  word that is unique within the spelling.
- The word is recorded in `data/url-slugs.json`, chosen by a person, an
  `{{etymid}}`, or a model, and **never derived during the build**.
- Old hash links are redirected in the page, indefinitely.

**Rejected.**
- `/<spelling>/<word>`: takes over the site's root.
- `/yo/<spelling>-<word>`: hyphens make it ambiguous.
- Ids in URLs: they break on edits.
- Deriving the word each build: rewording upstream moves pages
  ([L26](lessons.md#l26), [L30](lessons.md#l30)).

**Consequences.** A ledger to maintain, a continuity matcher
([L25](lessons.md#l25)), and a weekly human step ([ADR-10](#adr-10)).

<a id="adr-9"></a>
## ADR-9. Prerender at deploy time, not in git

**Context.** About 7,100 HTML pages (about 75 MB) are needed for crawlers and
for first paint.

**Decision.** Cloudflare Pages runs `npm run build` on deploy, and the pages are
gitignored.

**Rejected.** Committing the pages: thousands of changed files every week and a
repo that only grows.

**Consequences.**
- Every deploy depends on fetching the release from GitHub.
- The deployed site can be built from a newer release than the committed data
  ([context](context-and-data-flow.md#system-context)).
- The way out, if it's ever needed: commit the pages and set the build command
  to none.

<a id="adr-10"></a>
## ADR-10. The refresh never stops for an address; one weekly PR settles them

**Context.** A build that refused unknown ids took the site down for one new
word. Refreshes then stopped unnoticed for a fortnight.

**Decision.**
- Every unsettled change is served in a safe form (provisional, 302, or the old
  spelling) and listed on one sheet, grouped by spelling, in a "Dictionary
  changes" PR.
- Merging is the sign-off.
- Only a flood (more than 2% unsettled) stops the build.

**Rejected.**
- Failing the build.
- Separate tools per kind of change: a word that left and a word that arrived
  with the same spelling are usually one word, and only side by side does that
  show.
- Terminal-only scripts.

**Consequences.** Every state needs a safe serving form
([entry-identity](entry-identity.md)), and a person must merge a PR most weeks.
See [L27](lessons.md#l27).

<a id="adr-11"></a>
## ADR-11. Fetch releases by redirect, with no credential

**Context.** GitHub's API rate limit is shared per IP across Cloudflare's build
fleet.

**Decision.** `/releases/latest/download/<asset>`, with the tag taken from the
redirect.

**Rejected.** A token: owned by a person, invisible, and it expires silently
([L24](lessons.md#l24)).

**Consequences.** None known. Retries cover GitHub's own bad minutes.

<a id="adr-12"></a>
## ADR-12. Revalidate everything that isn't fingerprinted

**Context.** `app.js` and `entries.json` keep the same names forever and must
match.

**Decision.** `max-age=0, must-revalidate`, except `/fonts/*` (content-hashed
names, `immutable`). The service worker's cache is named after the build stamp.

**Rejected.** Longer `max-age` without fingerprints, which only widens the blast
radius of a bad deploy.

**Consequences.**
- About one round trip on a warm cache.
- A Cloudflare dashboard setting must not override it ([L42](lessons.md#l42)).
- The way out: fingerprint first, then cache forever.

<a id="adr-13"></a>
## ADR-13. Per-gloss BM25 with hard Yorùbá tiers, in one shared file

**Context.** Search runs both directions at once over one result list.

**Decision.**
- Whole-string Yorùbá matches (exact, tone-insensitive, orthography-insensitive)
  are identifications and always win.
- Prefixes, synonyms, phrase words and English compete on score.
- English documents are per gloss, and an entry scores as its best one.
- The ranking lives in `public/english-relevance.js` and is loaded unchanged by
  the browser and by the checkers.

**Rejected.**
- One document per entry: penalizes important words ([L38](lessons.md#l38)).
- Bonuses keyed on the address word ([L40](lessons.md#l40)).
- Softening the Yorùbá tiers: trades a Yorùbá answer for an English one.

**Consequences.** Every ranking change is measured over 400+ queries with
`check:drift` and checked against the fixture shared with the platform
([L39](lessons.md#l39), [L41](lessons.md#l41)).
