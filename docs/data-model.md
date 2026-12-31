# Data model: Wiktionary → Kaikki → kaikki-yoruba → yorubadict

A word passes through four representations, each made by someone else's rules, before a reader sees it. This document follows one word through all four, then lists [the gaps](#the-gaps). The full field-by-field crosswalk is an [appendix](#crosswalk) at the end. Read the [Primer](primer.md) first if Wiktionary pages and templates are new to you.

**This dictionary needs more specific facts than Wiktionary states**, mainly *which meaning* a reference points at, and most of the inference in this repo exists to fill that difference. Each part of the inference logic covers a row in the gaps table.

Lessons are cited as L-numbers; see [lessons.md](lessons.md).

Every example below is real. Wikitext was fetched from en.wiktionary on 2026-10-17. The Kaikki records come from the extract published on kaikki.org the same day (6,284 records). kaikki-yoruba entries come from its latest release on that date. yorubadict output is `public/data/entries.json` at build-20 (unchanged since build-18).

---

## The four layers at a glance

| | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| **Made by** | Editors, by hand | [wiktextract](https://github.com/tatuylonen/wiktextract), run by kaikki.org | `SpeakNigeriaOrg/kaikki-yoruba` (ours) | This repo |
| **Format** | Wikitext pages, plus Lua data modules | JSONL, one record per line | `entries.json`, an object keyed by id, plus `metadata.json` | `public/data/*.json`, plus one HTML page per address |
| **Unit** | A page, whose title is the spelling with tones removed | One record per *(page, language, etymology section, part of speech)* | Same unit as Kaikki: one entry per record | Same unit, plus an address and synthesized links |
| **Identifier** | Page title and section position, nothing stable | `senses[].id`: `en-<page>-yo-<pos>-<hash>`, or `…-yo:<name>` for a sense with a `{{senseid}}` | `id` = first sense's id ([L16](lessons.md#l16)) | `id` inside a build; `path` (`/yo/<spelling>/<word>`) in public ([L26](lessons.md#l26)) |
| **Changes** | Any time | Re-extracted regularly | Weekly, Monday 06:00 UTC, release `build-<n>` | Weekly, Monday 09:00 UTC, plus every push |
| **Owns** | The facts | Turning markup into structure | Parsing, normalization, morpheme extraction and resolution, dialect import ([L22](lessons.md#l22)) | Resolving cross-references, synthesis, confidence, validation, search, addresses |

---

## How one page becomes records

Wiktionary's unit is the **page**, and a Yorùbá page title drops tone marks (but keeps underdots). Page `kọ` therefore holds three different spellings and seven unrelated words. Kaikki splits it into one record per etymology *and* part of speech, and an entry's id is its first sense's id.

```mermaid
flowchart LR
  P["page: kọ"] --> G["==Gun==<br/>(another language, not extracted)"]
  P --> Y["==Yoruba=="]
  Y --> E1["===Etymology 1===<br/>{{etymid|yo|refuse}}"] --> V1["====Verb====<br/>{{yo-pos|verb|kọ̀}}"] --> R1["record kọ̀ · verb<br/>en-kọ-yo-verb-gYxwiiH2"]
  Y --> E2["===Etymology 2===<br/>{{etymid|yo|teach}}"] --> V2["====Verb====<br/>kọ́ · 2 definitions"] --> R2["record kọ́ · verb<br/>en-kọ-yo-verb-LIho60Gm"]
  Y --> E3["===Etymology 3===<br/>{{etymid|yo|negation particle}}"] --> V3["====Particle====<br/>kọ́"] --> R3["record kọ́ · particle"]
  Y --> E4["Etymology 4 · hang · kọ́"] --> R4["record kọ́ · verb"]
  Y --> E5["Etymology 5 · write · kọ"] --> R5["record kọ · verb<br/>en-kọ-yo-verb-GyIdbR6y"]
  Y --> E6["Etymology 6 · stub · kọ"] --> R6["record kọ · verb"]
  Y --> E7["Etymology 7 · recite · kọ"] --> R7["record kọ · verb"]
```

Consequences that recur throughout the code:

- **`headword` is the page title**, `"kọ"` for all seven. It names a page, not a word ([L2](lessons.md#l2)). The word is `canonicalForm.value`.
- **The id contains the page title, not the spelling**, so it can't tell `kọ̀` from `kọ́`. It is derived from the first sense, so editing that sense can give a new id ([L25](lessons.md#l25)).
- **One section can become several records.** An etymology with a verb and a preposition (`de`, "arrive") is two records that share one `{{etymid}}` ([L3](lessons.md#l3)).
- **One section can span spellings.** `o` etymology 1 is the letter `o` and its name `ó` ([L2](lessons.md#l2)).
- **`etymology_number` exists only when a page has more than one etymology for that language** (1,803 of 6,284 records). It is a **string**, `"2"`, not `2`.

---

## One word through all four layers

`àkọtọ́` ("orthography") is built from `à-` + `kọ` "to write" + `tọ́` "to be correct". Its page carries an `id2=write` pointer, added through `tools/wiktionary` in August 2026, so this is a word where Wiktionary *does* say which meaning was used. Most words don't (see [the gaps](#the-gaps)).

### 1. Wiktionary (page `akọtọ`)

```wikitext
==Yoruba==

===Etymology===
{{af|yo|à-|kọ|tọ́|t1=nominalizing prefix|t2=to write|id2=write|t3=to be correct}}

===Pronunciation===
* {{yo-IPA|àkọtọ́}}

===Noun===
{{yo-noun|àkọtọ́}}

# [[orthography]]
```

And on page `kọ`, the section that pointer names:

```wikitext
===Etymology 5===
{{etymid|yo|write}}
...
====Verb====
{{yo-pos|verb|kọ}}

# to [[write]]
```

The page title (`akọtọ`) is untoned. The word's full spelling appears only inside templates. `kọ` in `{{af}}` is a *spelling*. `id2=write` makes it a *meaning*, and it works only because page `kọ` carries `{{etymid|yo|write}}`.

### 2. Kaikki (one JSONL line, abridged)

```json
{
  "word": "akọtọ",
  "pos": "noun",
  "forms": [{ "form": "àkọtọ́", "tags": ["canonical"] }],
  "etymology_text": "à- (“nominalizing prefix”) + kọ (“to write”) + tọ́ (“to be correct”)",
  "etymology_templates": [{
    "name": "af",
    "args": { "1": "yo", "2": "à-", "3": "kọ", "4": "tọ́",
              "t1": "nominalizing prefix", "t2": "to write", "id2": "write", "t3": "to be correct" },
    "expansion": "à- (“nominalizing prefix”) + kọ (“to write”) + tọ́ (“to be correct”)"
  }],
  "etymology_links": [["à-", "a-#Yoruba"], ["kọ", "kọ#Yoruba:_write"], ["tọ́", "tọ#Yoruba"]],
  "sounds": [{ "ipa": "/à.kɔ̄.tɔ́/" }],
  "senses": [{ "id": "en-akọtọ-yo-noun-B05VbMxD", "glosses": ["orthography"],
               "links": [["orthography", "orthography"]], "categories": [ … 6 … ] }]
}
```

Kaikki keeps the template arguments verbatim, so `id2` survives here. `etymology_links` also shows the anchor resolved (`kọ#Yoruba:_write`). There is no `etymology_number`, because the page has one etymology. The canonical spelling is a form tagged `canonical`, separate from `word`.

### 3. kaikki-yoruba (one entry, abridged)

```json
{
  "id": "en-akọtọ-yo-noun-B05VbMxD",
  "headword": "akọtọ",
  "canonicalForm": { "value": "àkọtọ́", "inferenceMethod": "explicit_canonical_tag",
                     "confidence": 1, "originalValue": "akọtọ" },
  "forms": { "exact": "àkọtọ́", "toneInsensitive": "akọtọ", "orthographyInsensitive": "akoto" },
  "etymologyNumber": null,
  "etymologyTemplates": [{ "name": "af", "args": { …same as Kaikki, expansion dropped… } }],
  "etymologyMorphemes": [
    { "form": "à-", "gloss": "nominalizing prefix", "bound": true,
      "analysis": 0, "analysisTemplate": "af", "resolved": false, "entryIds": [] },
    { "form": "kọ", "gloss": "to write", "bound": false, "analysis": 0, "analysisTemplate": "af",
      "resolved": true,
      "entryIds": ["en-kọ-yo-verb-GyIdbR6y", "en-kọ-yo-verb-u-6jy5Qm", "en-kọ-yo-verb-sDslcFv0"] },
    { "form": "tọ́", "gloss": "to be correct", "bound": false, "analysis": 0, "analysisTemplate": "af",
      "resolved": true, "entryIds": [ …7 candidates… ] }
  ],
  "senses": [{ "id": "en-akọtọ-yo-noun-B05VbMxD", "glosses": ["orthography"], "rawGlosses": ["orthography"],
               "tags": [], "examples": [], "links": ["orthography"], "altOf": [],
               "synonyms": [], "antonyms": [], "derivedTerms": [], "relatedTerms": [],
               "coordinateTerms": [], "hyponyms": [], "hypernyms": [] }],
  "provenance": { "source": "kaikki", "sourceLineIndex": … }
}
```

What changed:

- **The morphemes are extracted** from the template, and `tN` becomes `gloss` by content position ([L19](lessons.md#l19)).
- **`kọ` resolves to three candidates**: etymologies 5, 6 and 7, the three sections whose spelling is exactly `kọ`. The resolver keeps only exact-spelling candidates when any exist, which removes `kọ̀` and `kọ́`. It then orders the three by gloss overlap, which removes nothing ([L20](lessons.md#l20)).
- **`id2=write` is not on the morpheme.** It survives only inside `etymologyTemplates`, and the consumer has to pair it back ([L3](lessons.md#l3)).
- **`etymology_links`, `expansion` and `categories` are gone.**

### 4. yorubadict (`public/data/entries.json`, abridged)

```json
{
  "id": "en-akọtọ-yo-noun-B05VbMxD",
  "path": "/yo/akoto/orthography",
  "etymologyMorphemes": [
    { "form": "à-", "bound": true, "resolved": false, "entryIds": [], … },
    { "form": "kọ", "gloss": "to write", "entryIds": [ …same three… ],
      "anchor": "write", "chosenEntryId": "en-kọ-yo-verb-GyIdbR6y", "chosenBy": "anchor" },
    { "form": "tọ́", "gloss": "to be correct", "entryIds": [ …seven… ],
      "chosenEntryId": "en-tọ-yo-verb-I6M-dm1S", "chosenBy": "meaningTied" }
  ],
  …
}
```

and, on the other side, `kọ` etymology 5 (`/yo/ko/write`):

```json
{
  "usedInCompounds": [
    { "entryId": "en-akọtọ-yo-noun-B05VbMxD", "text": "àkọtọ́",
      "provenance": "attributed_from_etymology", "confidence": "anchor" }, … 4 more … ],
  "possiblyUsedIn": [
    { "text": "ayékòótọ́", "confidence": "meaningTied", … },
    { "text": "kọjá", "confidence": "noMeaning", … } ],
  "siblingEntryIds": ["en-kọ-yo-verb-u-6jy5Qm", "en-kọ-yo-verb-sDslcFv0"]
}
```

- **`kọ` is settled by the anchor.** yorubadict matched `id2=write` (from `etymologyTemplates`) with the `{{etymid|yo|write}}` in etymology 5's own `etymologyTemplates`.
- **`tọ́` is a guess.** Its recorded meaning, "to be correct", fits several candidates equally (`meaningTied`). The page shows a doubt badge, and `àkọtọ́` is listed under "Possibly used in" on all seven `tọ́` verbs (etymologies 4 to 10 of page `tọ`) ([L8](lessons.md#l8)). An `id3=` on Wiktionary would settle it.
- **Upstream's `usedInCompounds` is rebuilt.** kaikki-yoruba listed `àkọtọ́` under all three `kọ` entries. Here it is under "to write" only, and `kọ` "to stub" has nothing under "Used in" ([L8](lessons.md#l8)).
- **The two compounds that couldn't be settled** appear under all three meanings, as "Possibly used in".
- **The address** is a word from the ledger, not from the data ([L26](lessons.md#l26)).

---

<a id="the-gaps"></a>
## The gaps

What a dictionary page needs, set against what the source can say. Each row gives where Wiktionary *could* state the fact, whether it usually does, whether it reaches us, and what this repo does when it doesn't.

| # | yorubadict needs to know | Wiktionary can state it with | Usually stated? | Reaches yorubadict? | When it's missing, yorubadict… | Lessons |
|---|---|---|---|---|---|---|
| G1 | **Which meaning** a compound's part refers to | `{{etymid}}` on the parent's section + `idN=` on the compound | **Rarely.** 16 of 533 multi-etymology pages had any `{{etymid}}` at first; 253 morphemes are settled by an anchor at build-20 | `etymid`: yes. `idN`: only inside `etymologyTemplates`. A `{{senseid}}` name: only inside the sense's id | Tries, in order: anchor, meaning match, back-link. If those fail it lists the word under every candidate with a badge, and puts the gap on `/contribute` | [L1](lessons.md#l1), [L3](lessons.md#l3)–[L9](lessons.md#l9) |
| G2 | **Which entry** a synonym, derived or related term points at | Nothing usable. A list item is a spelling; a link targets a page | Never as structure | Bare spelling plus the meaning it was listed under | Alias tiers exact → tone → underdot, keeping case; homographs scored against the listing meaning; otherwise links to the first and says so | [L1](lessons.md#l1), [L12](lessons.md#l12)–[L14](lessons.md#l14) |
| G3 | Which etymology a Derived terms list belongs to | Its position under `===Etymology N===` | Always | Yes, on the record or on its single sense ([L17](lessons.md#l17)) | Trusted as a statement (tier D) when unambiguous, record-level lists only | [L10](lessons.md#l10), [L17](lessons.md#l17) |
| G4 | Which *definition* a relation belongs to | Placement under the `#` line | Often | Yes, `senses[]` lists (since build-13) | Rendered inline under that meaning | [L17](lessons.md#l17), [L21](lessons.md#l21) |
| G5 | The canonical spelling | Head template, tagged `canonical` | Mostly. 777 entries fall back (638 after the quality report leaves out single letters) | `canonicalForm` with confidence | Uses the page title; shows "spelling unconfirmed"; quality report | [L2](lessons.md#l2) |
| G6 | That a word is the reverse of a relation | The other page's own list | Inconsistently | Only if written | Synthesizes the reciprocal, marked ↺. The mark is removed where both sides agree | [L8](lessons.md#l8), [L14](lessons.md#l14) |
| G7 | That a different-looking word is a dialect variant, not the same word | `{{dialect synonyms}}` modules | 140 modules | Yes, via kaikki-yoruba's Lua import | Separate tier; never in the alias index | [L15](lessons.md#l15), [L18](lessons.md#l18) |
| G8 | Which decomposition a part belongs to, when a page offers several | Separate templates | Always | `analysis` index | One row per analysis | [L19](lessons.md#l19) |
| G9 | Which language a relation item is in | The template's language code | For descendants | `lang`, `langCode` | Items in other languages are never resolved against Yorùbá | [L20](lessons.md#l20) |
| G10 | **That this week's entry is last week's entry** | Nothing. No stable ids, and section numbers shift | Never | A sense id derived from the text | `continuity.mjs` matches on all evidence; a person settles the rest | [L16](lessons.md#l16), [L25](lessons.md#l25) |
| G11 | **An English word to name the address** | Closest thing: an `{{etymid}}` name | 140 ledger records came from one | `etymologyTemplates` | Ledger: etymid > model (per spelling group) > rule; reviewed weekly | [L26](lessons.md#l26), [L28](lessons.md#l28) |
| G12 | Whether a reference is a typo or a missing word | Nothing | — | — | Triaged in the quality report with `confidence` | [L14](lessons.md#l14) |

G1, G2, G10 and G11 are bold because the reader-facing dictionary depends on them most and the source states them least. G1 is the only one of the four that Wiktionary *can* express precisely, which is why `/contribute` and `tools/wiktionary` exist ([L4](lessons.md#l4)). The other three will always need inference, or a person.

---

<a id="dropped-on-the-way"></a>
## Dropped on the way

Fields that exist upstream and don't reach this repo. Most don't matter. Two are worth a decision.

| Field | Dropped by | Matters? |
|---|---|---|
| **`senses[].senseid`** | kaikki-yoruba `extractSenses` | **Not today, possibly later.** The name still arrives inside the sense's id (`en-sun-yo-verb-yo:to_roast`), but the `senseid` field is dropped, so `buildAnchorTable`'s `sense.senseid` branch never matches. No `idN` in current data names a senseid, so nothing is lost now. To use it: copy `senseid` in `extractSenses`, and strip Kaikki's `yo:` prefix in `buildAnchorTable` ([L22](lessons.md#l22)) |
| **`etymology_links`** | kaikki-yoruba | **Maybe.** It holds Kaikki's own resolution of each etymology link, including the anchor (`kọ#Yoruba:_write`). `anchorsForMorphemes` derives the same pairing from `args.idN`. It would be an independent check, not a new signal |
| `categories` | kaikki-yoruba | Not used. Categories written by `idN` ("…prefixed with a- (nominalizing prefix)") also show which sense a word was filed under, but `idN` already says that |
| `head_templates`, `expansion` | kaikki-yoruba | No. The written form comes through as the `canonical` form |
| `raw_tags`, `qualifier`, `topics`, `wikipedia`, `attestations` | kaikki-yoruba | Not used |
| `_dis1` on relation items | kaikki-yoruba | No. It carries no signal ([L20](lessons.md#l20)) |
| `etymologyTemplates` | yorubadict's `forBrowser` | No. Read at build time (anchors, validator), not needed in the browser |
| `rawGlosses`, `links`, `altOf`, `provenance`, `langCode` | yorubadict's `forBrowser` | No. Nothing in this repo reads them. Dropping these and `etymologyTemplates` cut `entries.json` by 18% |
| Empty relation arrays, on entries and senses | yorubadict's `forBrowser` | No. kaikki-yoruba always emits them; the browser doesn't need empty ones |

---

<a id="the-address-ledger"></a>
## The address ledger

The one dataset here that no upstream layer has. The lifecycle is in [entry-identity.md](entry-identity.md).

`data/url-slugs.json` (illustrative values; the real record for `kọ` etymology 5 has `source: "etymid"` and no retired pairs):

```json
{
  "version": 1,
  "published": true,
  "note": "…",
  "entries": {
    "<Kaikki entry id>": {
      "spelling": "ko",              // first segment: address.mjs's fold of the written form
      "word": "write",               // second segment: one English word, unique within the spelling
      "written": "kọ",               // the written form when the word was chosen
      "pos": "verb",
      "etymologyNumber": "5",
      "source": "model",             // model | hand | rule | etymid
      "approved": false,             // checked by a person in review
      "provisional": false,          // a placeholder: may be replaced without a redirect
      "retired": [["ko", "build"]],  // old [spelling, word] pairs; each becomes a 301
      "deferred": true,              // optional: left at its rule-made address on purpose
      "formerly": "<old id>",        // optional: the id this record had before a rename
      "notSameAs": ["<id>"],         // optional: pairings a person rejected; never offered again
      "review": […],                 // optional: automatic matches a person hasn't seen yet
      "gone": true                   // optional: a person confirmed the word left
    }
  }
}
```

At build-20 the `source` split is model 5,528, hand 454, rule 161 and etymid 140. No record has retired pairs yet, and one is `deferred`.

`data/address-history.json` keeps the before-picture of entries that vanished or changed id, so the weekly sheet can show old and new definitions side by side:

```json
{ "entries": { "<old id>": {
    "headword": "…", "pos": "…", "etymologyNumber": "…", "written": "…",
    "spelling": "…", "senseIds": ["…"], "definitions": ["…up to 5…"] } } }
```

It is written by the build, committed by the refresh, and never read by the site.

---

<a id="crosswalk"></a>
## Appendix: field crosswalk

"—" means the layer has no such thing. **Bold** marks a place where information is lost or changes meaning between layers.

### Identity and spelling

| Concept | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| Page | Page title: tones removed, underdots kept (except pages for single letters and diacritics) | `word` | `headword` | `headword`, used for links to Wiktionary, never shown as the word |
| The word as written | `{{yo-pos\|verb\|kọ́}}`, `{{head\|yo\|…\|head=}}`, `{{yo-noun\|…}}` | `forms[]` entry tagged `canonical`; `head_templates` | `canonicalForm {value, inferenceMethod, confidence, originalValue}`. **When there is no `canonical` tag it falls back to the page title** (`fallback_headword`, confidence 0.5) | Same. Shown with a "spelling unconfirmed" note when it's a fallback |
| Other spellings | `====Alternative forms====` / `{{alter}}`, head template args | other `forms[]` with tags | `altForms [{form, tags}]` | Part of `spellingsForEntry`, so alias index and search tiers ([L2](lessons.md#l2)) |
| Normalized spellings | — | — | `forms {exact, toneInsensitive, orthographyInsensitive}` | Alias tiers and search tiers ([L12](lessons.md#l12)). The **address** spelling is a different fold (`address.mjs`, ASCII) |
| Language section | `==Yoruba==` | `lang`, `lang_code` | `lang`, `langCode` | `langCode` dropped from the browser artifact (always `yo`) |
| Etymology section | `===Etymology N===`, unnumbered when there's only one | `etymology_number`: **string, absent when there's only one** | `etymologyNumber`: string or `null` | Same; shown beside sibling entries |
| Part of speech | `====Verb====` etc. | `pos` | `pos` | `pos` |
| Record identity | **none** | `senses[].id` | `id` = first sense id (`deriveEntryId`) | Internal key in a build. **Across builds it is evidence, not identity** ([L25](lessons.md#l25)) |
| Public address | — | — | — | `path` from `data/url-slugs.json` ([L26](lessons.md#l26)) |
| Entries sharing a spelling | Implied: several sections on one page | Separate records | Separate entries | `siblingEntryIds`, grouped on `forms.exact` ([L12](lessons.md#l12)) |

### Definitions

| Concept | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| A definition | `# to [[write]]` | `senses[].glosses` | `senses[].glosses` | Rendered; one search document per gloss ([L38](lessons.md#l38)) |
| Definition with grammar labels | `# {{lb\|yo\|transitive}} to pull` | `raw_glosses`, **only when it differs** (2,414 senses) | `rawGlosses`, falls back to `glosses` | Dropped from the browser and **never indexed** ([L20](lessons.md#l20)) |
| Labels, qualifiers | `{{lb}}`, `{{q}}` | `tags`, `raw_tags`, `qualifier`, `topics` | `tags` only | `tags` |
| Example | `#: {{uxi\|yo\|…\|…}}` | `examples [{text, translation, english, bold_*_offsets}]` | `examples [{text, translation}]` | Rendered; indexed at weight 0.3 |
| Links inside a definition | `[[write]]` | `links [[text, target]]` | `links [text]` | Dropped from the browser |
| "Alternative form of X" | `# {{alt form\|yo\|X}}` | `alt_of [{word, extra}]` | `altOf` | Dropped; not used |
| **A name for one definition** | `{{senseid\|yo\|…}}` on the definition line | `senses[].senseid` (15 senses), and the sense's `id` ends `-yo:<name>` | **The field is dropped.** `extractSenses` doesn't copy it; the name survives in `id` | `buildAnchorTable` reads `sense.senseid`, which never arrives. See [Dropped on the way](#dropped-on-the-way) |
| Categories | `{{c\|yo\|…}}`, and those implied by templates | `categories` | **Dropped** | — |

### Etymology and parts

| Concept | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| Etymology prose | Free text | `etymology_text` | `etymologyText` | Rendered |
| Etymology templates | `{{af}}`, `{{compound}}`, `{{reduplication}}`, `{{cog}}`, `{{etymid}}`… | `etymology_templates [{name, args, expansion}]` | `etymologyTemplates [{name, args}]` (`expansion` dropped) | Read at build time (anchors, validator); dropped from the browser |
| Resolved link targets | Rendered links, including `#Yoruba:_write` | `etymology_links [[text, "kọ#Yoruba:_write"]]` | **Dropped** | — |
| **A name for an etymology section** | `{{etymid\|yo\|write}}` at the top of the section | an `etymology_templates` item named `etymid` | Kept, inside `etymologyTemplates` | Anchor table ([L3](lessons.md#l3)). Also the first choice for a new entry's address word ([L28](lessons.md#l28)) |
| A word's parts | Positional args 2…n of `af`/`affix`/`prefix`/`compound`/`com`/`compound+`/`blend`; for `reduplication`, arg 3 (display form) if present, else arg 2 | Template `args` | `etymologyMorphemes [{form, gloss, bound, analysis, analysisTemplate, resolved, entryIds}]` ([L19](lessons.md#l19)) | Adds `anchor`, `chosenEntryId`, `chosenBy` |
| A part's meaning | `tN=` (by content position); `t=` or `4=` for `reduplication` | `args.tN` | `gloss` | Scored against candidates (`pickByDiscriminatingMeaning`, [L5](lessons.md#l5)) |
| **Which meaning of the part** | `idN=` pointing at an `{{etymid}}`/`{{senseid}}` name | `args.idN` | **Not on the morpheme.** Only in `etymologyTemplates` | Paired back on (template, form) by `anchorsForMorphemes` ([L3](lessons.md#l3)) |
| Competing decompositions | Several templates in one etymology | Several `etymology_templates` | `analysis` index per morpheme | One row per analysis |
| Which entries a part might be | — (a spelling) | — | `entryIds`: only exact-spelling candidates when any exist, then reordered by gloss overlap | `chosenBy` ∈ `anchor`, `anchorTied`, `meaning`, `backLink`, `meaningTied`, `noMeaning` ([L8](lessons.md#l8), [L9](lessons.md#l9)) |
| Words built from this one | **Not stated** (only implied by other pages' templates) | — | `usedInCompounds [{entryId, text, provenance: 'synthesized_from_etymology'}]`, **listed under every candidate** | Rebuilt: `usedInCompounds` (settled, with `confidence`) plus `possiblyUsedIn` ([L8](lessons.md#l8)) |

### Relations

| Concept | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| Lists for the whole word | `=====Derived terms=====` + `{{col3\|yo\|…}}`, `=====Synonyms=====`, etc., under an etymology/POS | `derived`, `related`, `synonyms`, `antonyms`, `coordinate_terms`, `hyponyms`, `hypernyms` on the record. **Placement depends on sense count** ([L17](lessons.md#l17)) | `derivedTerms`, `relatedTerms`, `synonyms`, `antonyms`, `coordinateTerms`, `hyponyms`, `hypernyms` | Each item gains `entryIds`, `resolved`, sometimes `matchedBy` and `resolution {method, candidateCount}` |
| Lists for one definition | `#: {{syn\|yo\|…}}` under a definition, **or** a Derived terms block under a single-definition POS | `senses[].synonyms` etc. | `senses[].synonyms` etc. Always present, often empty | Empty arrays dropped from the browser; rendered inline with their meaning ([L17](lessons.md#l17)) |
| A list item | A bare spelling, sometimes `<t:gloss>` | `{word, english, translation, _dis1, tags, topics}` | `{type: 'term', text, english, lang, langCode, roman}` (`_dis1` dropped, [L20](lessons.md#l20)) | Resolved through alias tiers ([L12](lessons.md#l12)–[L14](lessons.md#l14)) |
| The reverse direction | Only if the *other* page wrote it | — | — | `synthesizedRelations [{type, entryId, entryIds, text, provenance: 'synthesized', resolution, matchedBy?, claimedText?, sourceSenseIndex?}]`, marked ↺. `dialectOf` items carry `varieties` instead of `entryIds`/`resolution` |
| Descendants | `====Descendants====`, `{{desc\|en\|dodo}}` | `descendants` with `lang`/`lang_code` | `descendants`, `lang`/`langCode` kept | Items in other languages are never resolved against Yorùbá ([L20](lessons.md#l20)) |
| Dialect words | `{{dialect synonyms\|yo\|inú}}` → `Module:dialect synonyms/yo/inú` (Lua) | **Flattened into `synonyms` as table text** | `dialectSynonyms [{gloss, senseId, sourcePage, groups: [{family, group, varieties: [{name, display, variety, subdialect, terms: [{term, gloss, qualifier}], lat, long}]}]}]`, read from the Lua source; table text dropped ([L18](lessons.md#l18)) | Dialect search tier; `dialectOf` back-links behind guards ([L15](lessons.md#l15)) |

### Sound

| Concept | Wiktionary | Kaikki | kaikki-yoruba | yorubadict |
|---|---|---|---|---|
| Pronunciation | `{{yo-IPA\|àkọtọ́}}`, which derives IPA from the toned spelling | `sounds [{ipa, tags}]` | `ipa [{ipa, tags, note}]` | Rendered in DejaVu Sans Mono ([L44](lessons.md#l44)) |

### Exists only in yorubadict

| Field / file | What it is |
|---|---|
| `path` | Public address, from the ledger |
| `siblingEntryIds` | Other entries with this exact spelling |
| `etymologyMorphemes[].anchor / chosenEntryId / chosenBy` | Which candidate, and how it was chosen |
| `usedInCompounds[].confidence`, `possiblyUsedIn` | "Used in" split by certainty |
| `synthesizedRelations` | Reverse links Wiktionary didn't write |
| `public/data/search-index.json` | `yoruba {exact, tone, ortho, dialect, synonym, word}`; `english {postings, df, docEntryIds, docLengths, docSenseIdx, avgDocLength, totalDocs, glossDocCount, inheritedDocStart, slugDocStart, tokens, docSource, exactClauses}`; `components`; `mentioned`; `synonymReport` |
| `public/data/validation-report.json` | `issues [{kind, title, severity, effort, target, confidence, why, fix, count, pageCount, pages, pagesOmitted}]`, `summary`, release tag and date |
| `public/data/wiktionary-tasks.json` | The `/contribute` queue: `totals {pagesNeedingAnchors, references, byTier, resolvedByAnchorToday}`, `pages`. `resolvedByAnchorToday` counts anchor-table keys, not references ([revisions.md](revisions.md) #30) |
| `public/data/mentioned-words.json` | Words 2+ entries name that have no entry |
| `public/data/building-blocks.json` | The 25 roots and their examples |
| `public/data/version.json` | `{build, kaikkiReleaseTag, kaikkiSourceDate, entries}`; the service worker's cache name ([L42](lessons.md#l42)) |
| `data/url-slugs.json` | The address ledger ([above](#the-address-ledger)) |
| `data/address-history.json` | What vanished entries said ([above](#the-address-ledger)) |
| `data/scorecard.json` | Five counts per release, one line each, written by the build and compared in the refresh summary |
