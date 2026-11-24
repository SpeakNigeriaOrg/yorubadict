# Glossary

Words this codebase uses with a specific meaning. Several ordinary words (*spelling*, *word*, *page*, *entry*) mean different things here, and mixing them up has caused bugs ([L2](lessons.md#l2)).

The reader-facing site avoids most of these terms ("meaning", not "gloss"; "spelling unconfirmed", not "no canonical tag"). They are for code and docs.

## Spelling and identity

| Term | Means | Example |
|---|---|---|
| **Page** | A Wiktionary page. Its title drops tone marks and keeps underdots | `kọ` |
| **Headword** | The page title as Kaikki reports it (`word`). **Not** the word | `kọ` for all seven `kọ` entries |
| **Written form**, **canonical form** | The word as written, with tones: `canonicalForm.value` | `kọ́` |
| **Exact / tone-insensitive / orthography-insensitive** | The three normalizations in `forms` | `ilẹ̀` / `ilẹ` / `ile` |
| **Address spelling** | The first segment of an address: `address.mjs`'s ASCII fold of the written form | `ko` |
| **Entry** | One Kaikki record: one *(page, etymology section, part of speech)* | `kọ` etymology 5, verb |
| **Kaikki id**, **entry id** | The first sense's id: `en-<page>-yo-<pos>-<hash>`, or `…-yo:<name>` for a sense with a `{{senseid}}`. The key inside one build | `en-kọ-yo-verb-GyIdbR6y` |
| **Hash tail** | The last 8 characters of a Kaikki id. Often survives a page move or POS fix | `GyIdbR6y` |
| **Homograph**, **sibling** | Entries with the same exact written form. `siblingEntryIds` | the three `kọ` verbs |
| **Spelling group** | Entries with the same address spelling, named together | the words at `/yo/gba/…` |
| **Alias index** | Spelling → entry ids, from headword, canonical form and alt forms, in three tiers | — |
| **`matchedBy`** | Which alias tier found a reference: `exact`, `tone`, `underdot` | — |

## Etymology and meaning

| Term | Means |
|---|---|
| **Etymology section** | `===Etymology N===` on a page. One origin, possibly several parts of speech and spellings |
| **`{{etymid}}`**, **etymology name**, **anchor** | A name on an etymology section, e.g. `{{etymid\|yo\|write}}`, that other pages can point at |
| **`{{senseid}}`** | A name on one definition. Shares a namespace with etymids ([L35](lessons.md#l35)) |
| **`idN=`**, **pointer** | On `{{af}}`/`{{compound}}`: which named meaning the Nth part refers to |
| **`tN=`** | The Nth part's recorded meaning (gloss) |
| **Morpheme**, **component**, **part** | One element of a word's decomposition. **Bound**: a prefix like `à-`, not a word on its own. **Free**: a real word |
| **Analysis** | One decomposition. A page may record several competing ones (`analysis` index) |
| **Candidates** | The entries a part's spelling could mean (`entryIds`) |
| **`chosenBy`** | How a part's meaning was picked: `anchor`, `anchorTied`, `meaning`, `backLink`, `meaningTied`, `noMeaning`. The last two are guesses |
| **Back-link** | A synthesized `derivedFrom` relation from another page's derived-terms list |
| **Reachable** | A section a part's spelling can point at, given its tone ([L7](lessons.md#l7)) |
| **Gloss** | A definition string. Used in code only |
| **Pointer definition** | A definition that only refers elsewhere: "alternative form of…", "archaic spelling of…" |

## What the reader sees

| Term | Means |
|---|---|
| **Component words** | A word's parts, in order, joined by `+` |
| **Used in** | Words built from *this meaning*: settled (`usedInCompounds`), merged with Wiktionary's own derived terms |
| **Possibly used in** | Words built from this spelling where the meaning is a guess. Listed under every candidate (`possiblyUsedIn`) |
| **Derived from / Possibly derived from** | Back-links: other pages' claims that this word came from them. "Possibly" when the match was loose |
| **↺** | Synthesized: inferred here, not stated by Wiktionary. Not shown where both sides agree |
| **Doubt badge** | A count or "?" on a pill where the link is a guess. Marks doubt, not shared spelling |
| **Mentioned word** | A word 2+ entries name that has no entry of its own. Gets a page, never a stub entry |
| **Dialect synonym** | A different word used by a variety. **Not** an alternative form ([L15](lessons.md#l15)) |
| **Building block** | A root that builds many words, keyed on meaning (`chosenEntryId`) |

## Addresses

| Term | Means |
|---|---|
| **Address** | `/yo/<spelling>/<word>`. The public, stable identity |
| **Ledger** | `data/url-slugs.json`: entry id → spelling + word. Read by the build, never written by it |
| **Provisional** | A placeholder name that can be replaced without a redirect |
| **Deferred** | Left at its rule-made address on purpose, and not asked about again |
| **Retired** | An old `[spelling, word]` that now returns 301 to the live address |
| **Published** | Ledger flag. Until it is true, changes create no redirects ([L29](lessons.md#l29)) |
| **Newcomer** | An entry with no ledger record this build |
| **Orphan** | A ledger record whose entry vanished this build |
| **Automatic / probable match** | Continuity tiers: clear one-to-one evidence, or a person decides |
| **Flood** | More than `max(25, 2%)` unmatched or probably matched addresses in one build. Stops the build |
| **Sheet** | `tools/slugs/changes.md` in the weekly "Dictionary changes" PR |

## Work queues

| Term | Means |
|---|---|
| **Quality report** | `validation-report.json`, shown in the Data quality panel. Issues carry `effort` (`easy`, `mechanical`, `expertise`, `info`) **and** `confidence` |
| **Tier A** | Contribute list: the part's recorded meaning matches exactly one reachable section. Suggested |
| **B1 / B2** | Several sections match / none match |
| **C** | No meaning recorded; needs research |
| **S** | The meaning matches only a section the spelling can't reach. Tone looks wrong |
| **D** | The parent page's derived-terms list already says which section |
| **X** | That list and the word's own gloss disagree. Nothing asserted |
| **Dangling pointer** | An `idN` naming an etymid that doesn't exist |

## Search

| Term | Means |
|---|---|
| **Hard tiers** | Exact, tone-insensitive and orthography-insensitive Yorùbá matches, then the dialect tier. Always ranked first |
| **Soft tiers** | Prefix, synonym and phrase-word matches, ranked by score together with English results |
| **Document** | One gloss (or example, inherited meaning, or address word) in the English BM25 index |
| **Inherited document** | A naming entry's meaning attached to the synonym it names ([L39](lessons.md#l39)) |
| **Exact clause** | A gloss clause equal to the query, which earns a bonus |

## Pipeline

| Term | Means |
|---|---|
| **Release** | A kaikki-yoruba GitHub Release, `build-<n>`, holding `entries.json`, `metadata.json` and `dialect-synonyms.json` |
| **Refresh** | The Monday `refresh.yml` run |
| **Floor** | A build assertion that something is non-empty, or above a minimum ([L21](lessons.md#l21)) |
| **Paint gate** | `afterPaint()`: the dictionary, service worker and analytics wait for the largest-contentful-paint entry ([L45](lessons.md#l45)) |
