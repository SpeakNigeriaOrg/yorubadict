# Context and data flow

Two views of how the dictionary sits among the systems it depends on.

1. **[System context](#system-context)**: who and what is outside this repo, and
   what passes between them.
2. **[Data flow](#data-flow)**: the path a fact takes from a Wiktionary page to a
   reader's screen, stage by stage, including the two loops that run back
   upstream.

Edges and boxes carry lesson numbers (`L14`) where a lesson explains a rule on
that path; see [lessons.md](lessons.md). The tables under each diagram link them.
For the shapes of the data on each edge, see [data-model.md](data-model.md). For
contracts, cadences and failure modes, see [integrations.md](integrations.md).

---

<a id="system-context"></a>
## System context

```mermaid
flowchart TB
  editors(["Wiktionary editors"])
  maint(["Speak Nigeria maintainers"])
  readers(["Readers"])

  subgraph wm["Wikimedia"]
    wikt["en.wiktionary.org<br/>Yorùbá entries +<br/>Module:dialect synonyms/yo/*"]
  end

  subgraph upstream["Upstream data"]
    kaikki["kaikki.org<br/>wiktextract JSONL"]
    ky["kaikki-yoruba<br/>(ours) weekly Mon 06:00 UTC<br/>GitHub Release build-N"]
    platform["yoruba_student_dict_platform<br/>(sibling consumer)"]
  end

  subgraph repo["yorubadict (this repo)"]
    refresh["refresh.yml<br/>Mon 09:00 UTC"]
    main[("main branch<br/>public/data · ledger ·<br/>search fixture · frequency lists")]
    changes["changes.yml<br/>'Dictionary changes' PR"]
    tools_w["tools/wiktionary<br/>(Pywikibot, run by hand)"]
    tools_s["tools/slugs<br/>(address naming)"]
  end

  cf["Cloudflare Pages<br/>build on push · yorubadict.com"]
  model["Claude model<br/>(offline, slug proposals only)"]
  analytics["Google Ads tag · PostHog"]
  leipzig["Leipzig corpora"]

  editors -- "edit pages" --> wikt
  wikt -- "dump · L16 L17 L18 L20" --> kaikki
  kaikki -- "JSONL · L19" --> ky
  wikt -- "Lua dialect modules · L18" --> ky
  ky -- "entries.json, metadata.json · L21 L22 L24" --> refresh
  ky -- "same release" --> platform
  ky -- "fetched again at deploy · L23" --> cf
  platform -. "shared search fixture · L41" .- main
  refresh -- "commit data, renames · L23" --> main
  refresh -- "opens PR or issue · L27" --> maint
  maint -- "settle sheet · L25 L26" --> changes
  changes -- "ledger · L26" --> main
  maint -- "propose, edit, confirm · L31–L37" --> tools_w
  tools_w -- "{{etymid}}, idN= edits · L32 L33" --> wikt
  maint --> tools_s
  tools_s -- "batched questions · L28" --> model
  tools_s --> main
  leipzig -- "snapshot, CC BY 4.0" --> main
  main -- "push" --> cf
  cf -- "static pages + JSON · L42 L43 L45" --> readers
  readers -- "/contribute → edit · L4 L31" --> wikt
  readers -. "after paint, with consent" .-> analytics
```

### What crosses each boundary

| From → to | What | Contract / cadence | Lessons |
|---|---|---|---|
| Editors → Wiktionary | Wikitext edits | Any time. The only source of facts | [L4](lessons.md#l4) |
| Wiktionary → kaikki.org | Page dump → wiktextract | kaikki.org's schedule, "usually weekly" | [L16](lessons.md#l16), [L17](lessons.md#l17), [L18](lessons.md#l18), [L20](lessons.md#l20) |
| kaikki.org → kaikki-yoruba | `kaikki.org-dictionary-Yoruba.jsonl` | Fetched Mon 06:00 UTC. **kaikki.org marks this URL deprecated** ([integrations](integrations.md#kaikki)) | [L19](lessons.md#l19) |
| Wiktionary → kaikki-yoruba | `Module:dialect synonyms/yo/*` (about 140 Lua pages) through the API | Same run; non-fatal, falls back to the committed snapshot | [L18](lessons.md#l18) |
| kaikki-yoruba → yorubadict | Release `build-N`: `entries.json`, `metadata.json` | Fetched by redirect, not the API | [L21](lessons.md#l21), [L22](lessons.md#l22), [L24](lessons.md#l24) |
| kaikki-yoruba → platform | The same release | The platform's own ingest | [L22](lessons.md#l22) |
| yorubadict ↔ platform | `build/fixtures/search_agreement.json`, committed to both | By hand, when ranking changes | [L41](lessons.md#l41) |
| refresh.yml → repo | `public/data/*`, `data/url-slugs.json` (renames), `data/address-history.json`, `build/validation-report.json` | One commit per changed release | [L23](lessons.md#l23) |
| refresh.yml → maintainers | "Dictionary changes" PR; "Dictionary refresh needs you" issue | Only when a person is needed | [L27](lessons.md#l27) |
| Maintainers → changes.yml | Edits to `tools/slugs/changes.md`, then merge | Merge is the sign-off | [L25](lessons.md#l25), [L26](lessons.md#l26) |
| tools/wiktionary → Wiktionary | `{{etymid}}` names, `idN=` pointers | One page per run, typed confirmation, 60 s between saves | [L31](lessons.md#l31)–[L37](lessons.md#l37) |
| tools/slugs → model | One spelling group per question | Offline, never in the build | [L26](lessons.md#l26), [L28](lessons.md#l28) |
| Repo → Cloudflare Pages | Push to `main` → `npm run build` | **Builds against whatever release is latest at deploy time** | [L23](lessons.md#l23), [L24](lessons.md#l24) |
| Cloudflare → readers | ~7,100 HTML pages + `/data/*.json` | `max-age=0, must-revalidate` | [L30](lessons.md#l30), [L42](lessons.md#l42)–[L45](lessons.md#l45) |
| Readers → Wiktionary | Edits suggested by `/contribute` and the quality panel | Live there at once; here after the next refresh | [L4](lessons.md#l4), [L31](lessons.md#l31) |

Two properties of this picture are easy to miss:

- **No fact originates in this repo.** Every improvement to a definition,
  etymology or relation is made on Wiktionary and comes back through two other
  systems a week later. The only data this repo owns is the address ledger and
  the hand-written pages.
- **The deployed site and the committed data can be built from different
  releases.** `refresh.yml` commits what it built on Monday. Cloudflare rebuilds
  from the *latest* release on every push. Within a week these agree, and the
  build handles the difference safely, because new ids are matched or served
  provisionally ([L27](lessons.md#l27)).

---

<a id="data-flow"></a>
## Data flow

How one fact moves, and where in the pipeline each inference happens. The
yorubadict stages are numbered as `build/normalize.mjs` prints them.

```mermaid
flowchart TB
  subgraph W["Wiktionary"]
    w1["page wikitext<br/>title = untoned spelling · L2"]
    w2["Lua dialect modules"]
  end

  subgraph K["kaikki.org"]
    k1["wiktextract<br/>1 record per page×etymology×POS · L16<br/>relation lists on record OR sense · L17<br/>dialect tables flattened · L18"]
  end

  subgraph KY["kaikki-yoruba"]
    ky1["parse + normalizeRecord<br/>canonicalForm, forms, ids · L16"]
    ky2["relationDebris<br/>drop table text whole · L18"]
    ky3["dialectSynonyms<br/>from Lua source · L18"]
    ky4["extractEtymologyMorphemes<br/>template rules · L19"]
    ky5["morphemeResolution<br/>entryIds; usedInCompounds fanned out · L8 L20"]
    rel[("Release build-N<br/>entries.json")]
  end

  subgraph YD["yorubadict · build/normalize.mjs"]
    s1["1 · loadEntries<br/>redirect, not API · L24"]
    s2["2 · synthesizeRelationships"]
    s2a["alias tiers exact→tone→underdot<br/>case kept · L12 L13"]
    s2b["resolve relation lists<br/>both levels · L17 L20"]
    s2c["reciprocals ↺, carrying matchedBy · L14"]
    s2d["anchors → meaning → back-link<br/>chosenBy · L3 L5 L9"]
    s2e["attributeUsedIn<br/>Used in / Possibly used in · L8"]
    s3["3 · attachAddresses<br/>ledger + continuity · L25–L27"]
    s3b["validation report · L11 L14"]
    s3c["mentioned words"]
    s4["4 · search index<br/>per-gloss, frozen stats · L38–L40"]
    s5["5 · building blocks · L1"]
    s6["wiktionary tasks<br/>tiers A B1 B2 C S D X · L6 L7 L10"]
    s7["prerender ~7,100 pages<br/>sitemap, _redirects · L30"]
    asserts{{"floors and budgets · L21"}}
  end

  subgraph OUT["Shipped"]
    o1["/data/entries.json<br/>/data/search-index.json"]
    o2["/yo/spelling/word.html"]
    o3["/contribute · quality panel"]
  end

  ledger[("data/url-slugs.json")]
  sheet["weekly sheet → PR → changes.yml"]
  wtool["tools/wiktionary<br/>human-gated · L31–L37"]

  w1 --> k1 --> ky1 --> ky2 --> ky4 --> ky5 --> rel
  w2 --> ky3 --> ky2
  rel --> s1 --> s2
  s2 --- s2a & s2b & s2c & s2d & s2e
  s2 --> s3 --> s3b --> s3c --> s4 --> s5 --> s6 --> s7
  ledger --> s3
  s3 -- "newcomers, renames, drift" --> sheet --> ledger
  s4 --> asserts
  s7 --> asserts
  s7 --> o2
  asserts --> o1
  s3b --> o3
  s6 --> o3
  o3 -- "people edit" --> w1
  s6 -- "worksheet" --> wtool -- "one page, confirmed" --> w1
```

### Stage by stage

| Stage | Where | Turns this… | …into this | The inference it makes | Lessons |
|---|---|---|---|---|---|
| Extraction | kaikki.org | Wikitext | One JSON record per *(page, etymology, POS)* | Where a relation list attaches (record or sense); flattening dialect tables | [L16](lessons.md#l16)–[L18](lessons.md#l18) |
| Normalize | kaikki-yoruba `normalizer.mjs` | Kaikki record | Entry with `canonicalForm`, `forms`, relation lists at both levels | Canonical spelling falls back to the page title (confidence 0.5) | [L2](lessons.md#l2), [L16](lessons.md#l16), [L17](lessons.md#l17) |
| Debris and dialects | kaikki-yoruba `relationDebris.mjs`, `dialectSynonyms.mjs` | Flattened tables; Lua modules | Lists without table text; structured `dialectSynonyms` | Which homograph a dialect dataset belongs to (gloss overlap) | [L18](lessons.md#l18) |
| Morphemes | kaikki-yoruba `normalizer.mjs`, `morphemeResolution.mjs` | `etymology_templates` | `etymologyMorphemes` with candidate `entryIds`; `usedInCompounds` | Tone-exact first; gloss overlap *orders* candidates | [L8](lessons.md#l8), [L19](lessons.md#l19), [L20](lessons.md#l20) |
| 1 · Load | `loadEntries.mjs` | Release assets | Entries + tag + source date | — | [L23](lessons.md#l23), [L24](lessons.md#l24) |
| 2 · Relationships | `relationships.mjs` | Spellings in lists and templates | Resolved items, reciprocals, `chosenBy`, `siblingEntryIds`, rebuilt Used in | **Most of the guessing in the system** ([G1, G2, G6](data-model.md#the-gaps)) | [L1](lessons.md#l1)–[L3](lessons.md#l3), [L5](lessons.md#l5), [L8](lessons.md#l8), [L9](lessons.md#l9), [L12](lessons.md#l12)–[L15](lessons.md#l15) |
| 3 · Addresses | `slugs.mjs`, `continuity.mjs`, `address.mjs` | Entries + ledger + last week's entries | `path` per entry; redirects; newcomers; moves | Which new id is which old entry ([G10](data-model.md#the-gaps)) | [L25](lessons.md#l25)–[L30](lessons.md#l30) |
| 3 · Report | `validator.mjs` | Unresolved references, anchors, newcomers | `validation-report.json`, a work queue | Typo or missing word, with `confidence` | [L11](lessons.md#l11), [L14](lessons.md#l14), [L19](lessons.md#l19) |
| 3 · Mentioned | `mentioned-words.mjs` | Sense synonyms naming non-entries | Pages for words named by 2+ entries | Convergence as evidence; never a stub entry | — |
| 4 · Search | `search-index.mjs` | Entries, synonyms, address words | Yorùbá tiers, English BM25 | What a query might mean | [L38](lessons.md#l38)–[L40](lessons.md#l40) |
| 5 · Building blocks | `building-blocks.mjs` | `chosenEntryId` counts, frequency lists | 25 roots × 5 examples | Commonness from outside data | [L1](lessons.md#l1), [L21](lessons.md#l21) |
| Tasks | `wiktionary-tasks.mjs` | Unsettled morphemes, anchor table | `/contribute` queue, tiered | Which section a component *probably* means | [L6](lessons.md#l6), [L7](lessons.md#l7), [L10](lessons.md#l10) |
| Prerender | `prerender.mjs` | Entries + paths + redirects | HTML pages, sitemap, `_redirects`, `404.html` | Which pages to advertise (not provisional ones) | [L30](lessons.md#l30) |
| Assertions | `normalize.mjs`, `refresh.yml` | Everything above | A failed build, not a quiet one | — | [L21](lessons.md#l21) |

### The two loops back upstream

The pipeline is not a line. Two loops close through people, and both are
deliberately slow:

1. **The meaning loop** (Wiktionary ← `/contribute` / `tools/wiktionary`). The
   build finds references it had to guess (G1) and turns each into an edit. A
   person checks it and makes it. A week later the anchor arrives through
   Kaikki and kaikki-yoruba, and that item moves from "Possibly used in" to
   "Used in" for good. This is the only loop that *removes* inference from the
   system, not just refining it ([L4](lessons.md#l4)).
2. **The address loop** (ledger ← weekly sheet). The build serves every change
   it can't settle in a safe form and writes it onto one sheet. A person settles
   it in a pull request, and the next build reads the result. This loop never
   blocks the pipeline ([L27](lessons.md#l27)). The details are in
   [weekly-refresh.md](weekly-refresh.md) and [entry-identity.md](entry-identity.md).
