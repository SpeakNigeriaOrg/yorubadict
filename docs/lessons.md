# Lessons

Each entry here is something this project learned the hard way: a concrete case
that went wrong, the rule that came out of it, and where that rule now lives.
The other documents in `docs/` don't explain these subtleties again. They point
here by number.

**The numbers are stable.** A lesson keeps its number when the text around it
changes, and a lesson that stops being true is struck through and kept, not
deleted or renumbered. Cite them as `L12` in commit messages, code comments and
review threads, and link to them as `docs/lessons.md#l12`.

Each lesson has four parts:

- **Case**: what actually happened, with the word it happened on.
- **Rule**: what the code now does because of it.
- **Lives in**: the files that hold the rule. Change those, and re-read the
  lesson first.
- **Learned in**: the commits where it was found, for the full measurement.

The [index at the end](#by-file) runs the other way, from a file to the lessons
it carries.

Themes:

- [A. What a reference does not say](#a-what-a-reference-does-not-say): L1–L11
- [B. Spelling, tone and case](#b-spelling-tone-and-case): L12–L15
- [C. How Kaikki reshapes Wiktionary](#c-how-kaikki-reshapes-wiktionary): L16–L20
- [D. The upstream contract](#d-the-upstream-contract): L21–L24
- [E. Identity and addresses](#e-identity-and-addresses): L25–L30
- [F. Writing back to Wiktionary](#f-writing-back-to-wiktionary): L31–L37
- [G. Searching this data](#g-searching-this-data): L38–L41
- [H. Delivery](#h-delivery): L42–L45

---

## A. What a reference does not say

Yorùbá builds words from words, and Wiktionary records that well. But a
reference on Wiktionary names a *spelling*, and this dictionary needs to know
which *meaning*. Most of the inference in `build/lib/relationships.mjs` exists to
cover the distance between those two. [data-model.md](data-model.md#the-gaps)
sets out that distance field by field.

<a id="l1"></a>
### L1. A spelling is not a meaning

**Case.** Wiktionary lists `gbígbá` as a derived term under all five `gbá`
etymologies. That isn't wrong, because partial reduplication is productive. But
`gbígbá`'s own entry documents one sense, so only one derivation is lexically
real, and the source never says which. In the same way, `nítorí` decomposes to a
morpheme spelled `ní`, four entries share that spelling, and the pill linked to
whichever came first: the name of the Latin letter N.

**Rule.** Every reference resolves to a *set* of candidate entries. Something
then has to choose among them, and the choice records how it was made
(`chosenBy`, `resolution.method`, `matchedBy`). Anything that counts meanings
counts on the choice, never on the spelling. Key Building Block Words is keyed
on `etymologyMorphemes[].chosenEntryId`, so `ní` the verb and `ní` the
preposition are listed separately.

**Lives in.** `build/lib/relationships.mjs` (`annotateMorphemeConfidence`,
`chooseAmongHomographs`), `build/lib/building-blocks.mjs`.
**Learned in.** `2b9884e`, `7433867`, `411ec3c`.

<a id="l2"></a>
### L2. A Wiktionary page is not a word

**Case.** Yorùbá page titles drop tone marks and keep underdots. The page `kọ`
holds seven etymologies spelled `kọ̀`, `kọ́` and `kọ`. Kaikki's `word` field
(our `headword`) is that page title, so it is the same string for all seven
and identifies none of them. Three more consequences:

- Link templates strip tone when they form their target, so
  `{{af|yo|ẹ̀-|kọ́}}` displays `kọ́` and links to page `kọ`. The work queue
  matched only literal page titles and missed 2,183 of 2,672 references (`594b144`).
- An anchor lives on the page `odo`, but the compound writes `odò`.
- One etymology section can span two spellings. Etymology 1 of `o` is the
  letter `o` *and* its name `ó`. Filing sections by their first entry's
  spelling made a worksheet contradict itself (`e9ce88b`).

**Rule.** Anything that keys on spelling uses every spelling an entry answers
to (`spellingsForEntry`: headword, canonical form, alt forms), never the page
title alone. Sections are grouped by *(section, spelling)*, and a section can
appear under two headings.

**Lives in.** `build/lib/orthography.mjs` (`spellingsForEntry`),
`build/lib/relationships.mjs` (`buildAnchorTable`),
`build/lib/wiktionary-tasks.mjs`, `tools/wiktionary/lib/data.py`.
**Learned in.** `5c0b227`, `594b144`, `e9ce88b`.

<a id="l3"></a>
### L3. An anchor is the only exact answer, so it wins outright

**Case.** Wiktionary *can* say which meaning a compound used. `{{etymid|yo|write}}`
names an etymology section, and `{{af|yo|à-|kọ|tọ́|…|id2=write}}` on `àkọtọ́`
points at it. Both halves were in the data, and the build read neither. A wrong
measurement (11 entries carry an anchor, when the real figure was 603) helped
keep it that way. Without the anchor, `pàdé` ("to meet") was shown as built from
`pa` ("to kill"), because the fallback is really "always etymology 1".

**Rule.** `chosenBy: 'anchor'` beats every heuristic and drops the doubt badge.
Two details each cost a debugging pass. Anchors are keyed on every spelling an
entry answers to ([L2](#l2)). And one anchor can name several entries, because
Kaikki splits a section into one record per part of speech, so the meaning
tiebreak runs *inside* the set the anchor allowed (`anchorTied`). That is how
`Kọlade` gets the verb `dé` and not the preposition.

**Lives in.** `build/lib/relationships.mjs` (`buildAnchorTable`,
`anchorsForMorphemes`, `annotateMorphemeConfidence`).
**Learned in.** `5c0b227`, `3157542`.

<a id="l4"></a>
### L4. Most anchors are missing, and the gap is ours to help close

**Case.** When anchors first went live they settled 9 references, because only
16 of 533 multi-etymology pages had any `{{etymid}}` at all. `agbẹjọro` shows the
gap: it writes `gbà id=take`, `ẹjọ́ id=law`, `rò id=think`, all correct, and none
of the target pages named a section. That is three careful references pointing
at nothing.

By build-17 (2026-09-21), anchors settled 345 references, and the work queue
still held 2,624 references across 329 pages.

**Rule.** The build turns every missing half into a concrete Wiktionary edit
(`/contribute`, `wiktionary-tasks.json`) and reports dangling pointers
(`dangling-sense-anchor`). `tools/wiktionary` carries out the edits a person
approves ([L31](#l31)). Each anchor that lands moves items from "Possibly used
in" to "Used in" for good. This is the one inference this project can *retire*
rather than refine.

**Lives in.** `build/lib/wiktionary-tasks.mjs`, `build/lib/validator.mjs`,
`tools/wiktionary/`.
**Learned in.** `5c0b227`, `6c95e03`, `1c4f041`.

<a id="l5"></a>
### L5. A word is evidence only if it fails to appear in every candidate

**Case.** Two stopword policies both failed. Filtering short words threw away
"on, at", which is the whole meaning of the preposition `ní`. Keeping every word
let "to" match every verb, so "to beat" scored the same against all five `gbá`
entries and the tie read as a match.

**Rule.** A word that appears in every candidate's definitions is dropped as
evidence. That kills "to", keeps "at", and gives no answer exactly when the
candidates can't be told apart. It replaced the stopword list, and it settled 131
more morphemes.

**Lives in.** `build/lib/relationships.mjs` (`pickByDiscriminatingMeaning`).
**Learned in.** `906b923`.

<a id="l6"></a>
### L6. Match whole alternatives, not phrases or substrings

**Case.** Three failures, each on the tier ("suggested") that the Contribute page
tells readers to trust:

- A substring test matched `Mọgbà`'s component meaning "I" against "alternative
  form of mu", because *alternative* contains an i.
- A phrase test matched `dàgbà`'s component "to become" against `di` etymology
  2, "to become opaque". That is a narrowing, not a synonym. The right section,
  etymology 3, reads "alternative form of da (to become)", and pointer
  definitions were excluded from matching altogether. The queue told people to
  write the wrong pointer 18 times on `di` alone.
- `stripLead` removed a leading "to " *before* trimming, so every alternative
  after the first comma kept its "to". Fixing the order moved 51 references to
  tier A (`c2fef8b`).

**Rule.** A Wiktionary definition is a comma- or semicolon-separated list of
near-synonyms. A meaning matches only if it equals a whole alternative. Matching
uses word boundaries, not a length floor, because a floor would also kill "war"
against "war, battle". A pointer definition is matched on its bracketed meaning.

**Lives in.** `build/lib/wiktionary-tasks.mjs` (`alternatives`,
`meaningMatchesDefinition`).
**Learned in.** `5c0b227`, `1def5ff`, `240ca72`, `c2fef8b`.

<a id="l7"></a>
### L7. Tone limits what a component can point at

**Case.** `ayékòótọ́` writes its component as untoned `kọ` and glosses it "to
reject". "To refuse, reject" is `kọ̀`, which is a different word. Proposing
`id=refuse` would have been an edit our own resolver rejects, and it would have
buried the real fault, a missing tone mark. The first version of the filter did
nothing at all, because it compared against `headword`. That is the untoned page
title, the same for every section ([L2](#l2)), so everything looked reachable.

**Rule.** The sections a component can reach come from the morpheme's own
resolved candidates (`entryIds`). A good meaning match in an unreachable section
becomes tier S, "tone looks wrong", and is not offered as an edit.
`pointers.py` refuses an unreachable name even when the name exists on the page,
and it says which spelling *would* reach it.

**Lives in.** `build/lib/wiktionary-tasks.mjs`, `tools/wiktionary/pointers.py`.
**Learned in.** `99d19da`, `58a2992`, `784c397`, `df4498f`.

<a id="l8"></a>
### L8. When you must guess, list under every candidate and badge the doubt

**Case.** `usedInCompounds` arrives from upstream fanned out across the whole
tone group. `kọ` "to stub, strike, hit" was shown as building `àròkọ` "essay".
Filing each compound under one guessed meaning instead does two kinds of harm at
once: the word appears under a meaning it doesn't belong to, *and* it
disappears from the one it does. Separately, putting a badge on every shared
spelling put a count on 22% of pages, and a warning that common stops being read.

**Rule.** `attributeUsedIn` rebuilds "Used in" as the exact inverse of the
resolved morpheme link. A compound settled by an anchor, a meaning match, a
back-link or a single candidate goes under one meaning, in `usedInCompounds`.
A compound settled only by a tiebreak or a fallback goes under *every*
candidate, in `possiblyUsedIn`, under a heading that says so. Badges mark doubt
(`noMeaning`, `meaningTied`, a loose match), not shared spelling. That brought
badges down to 10% of pages. The general rule is that a reader can recover from
a list marked "possibly", and can't recover from a confident wrong answer.

**Lives in.** `build/lib/relationships.mjs` (`attributeUsedIn`),
`public/entry-render.js`.
**Learned in.** `906b923`, `99d19da`, `bd0967f`.

<a id="l9"></a>
### L9. The other side of the page is evidence, but only for open guesses

**Case.** `nítorí`'s `ní` linked to the letter N. Further down the same rendered
page, the preposition `ní` "at, in" listed `nítorí` among its derived terms, on a
different Wiktionary page that an editor had filled in by hand.

**Rule.** `settleMorphemesByBackLink` lets a back-link decide, only for
`meaningTied` and `noMeaning` morphemes, and only when it names exactly one
candidate. An anchor outranks it, and a meaning match is not reopened. A
back-link that is itself torn between two candidates settles nothing.
Collapsing it to its own first pick would launder a guess into an answer. Any
new confidence value has to be added to every downstream list of "settled"
values. Without that, `attributeUsedIn` would stamp `backLink` on an item and
still file it under every candidate.

**Lives in.** `build/lib/relationships.mjs` (`settleMorphemesByBackLink`,
`attributeUsedIn`).
**Learned in.** `411ec3c`.

<a id="l10"></a>
### L10. A derived-terms list inside an etymology section is a statement

**Case.** `ìbọ̀sẹ̀` ("sock") glosses its component "to wear; cover". No match on
wording reaches "to insert into", but `bọ` etymology 3 lists the word outright
under its own Derived terms. An editor had already stated the fact an `idN`
would record.

**Rule.** Tier D, "the page already says so", is trusted when the derived word
has its own entry, names the parent exactly once, and is claimed by exactly one
etymology of that parent. Before it was built, 196 of 302 such claims had
already agreed with independent meaning matching. Where the list and the word's
own gloss disagree (tier X: `ológun` is listed under "twenty" but glosses its
component as "war"), nothing is asserted, because precedence is the wrong tool
for a contradiction.

**Lives in.** `build/lib/wiktionary-tasks.mjs`.
**Learned in.** `42b4520`.

<a id="l11"></a>
### L11. A missing etymology is not evidence against a derivation

**Case.** `ìgbá` and `ìré` are listed as derived terms elsewhere but have no
etymology section of their own.

**Rule.** That is reported as `derived-without-etymology`, a different action
from `ambiguous-derivation`. It means nobody has written one, and that is
exactly the gap the back-links exist to expose.

**Lives in.** `build/lib/validator.mjs`.
**Learned in.** `2b9884e`.

---

## B. Spelling, tone and case

<a id="l12"></a>
### L12. Tone and underdots make different words

**Case.** `gbà` "to accept" and `gbá` "to hit" are different words, not variants
of one. Grouping homographs on a normalized form would teach the reverse of how
the language works. 1,161 entries share an exact, tone-marked spelling with
another entry, and nothing on the page used to say so.

**Rule.** "Other entries with this spelling" groups on `forms.exact`, never on a
normalized form. The alias index keeps three tiers (exact, tone-insensitive,
underdot-insensitive) instead of one collapsed tier. An exact hit always wins,
and a looser hit records `matchedBy`. The address drops tone
(`/yo/gba/...`), so the English word has to carry the distinction instead
([L28](#l28)). Tone is never dropped from the page.

**Lives in.** `build/lib/orthography.mjs`, `build/lib/relationships.mjs`
(`buildAliasIndex`, `attachSiblings`).
**Learned in.** `2b9884e`, `ef6f2a8`.

<a id="l13"></a>
### L13. A fallback match must keep capitalization

**Case.** Yorùbá forms given names from common nouns (*Akin* from *akin*, *Olú*
from *olú*). Allowing a case difference in the tone fallback produced 86 matches,
and every one was wrong. `ẹ̀gún` (thorn) reached `Ègùn` (the Ogu people). In 31
of them a word was derived from itself, which took circular derivations from 1
to 17.

**Rule.** The fallback tiers require capitalization to agree, in both
directions. The dozen genuine sentence-case references lost with them stay in the
quality report as easy Wiktionary fixes. Getting a dozen right is not worth 86
wrong links.

**Lives in.** `build/lib/relationships.mjs` (`candidatesFor`).
**Learned in.** `ef6f2a8`.

<a id="l14"></a>
### L14. A loose match carries its doubt all the way to the reader

**Case.** `ilé` showed "Derived from lè, le, lé". What Wiktionary's `le` page
actually lists is `ìlè`, `ìle`, `ìlé`, low-tone nominalisations with no entries
here. The tone tier landed on `ilé`, and the reciprocal pass turned "lé produces
ìlé" into "ilé comes from lé". It printed that with `resolution.method: "unique"`,
the most confident value the schema has. `matchedBy: "tone"` was sitting on the
source item the whole time.

The same fold, applied in the quality report, turned 102 resolver *refusals* into
"easy wins with a known answer". Following them would have edited Wiktionary to
point `ta` at the Nupe people. Yorùbá makes nouns by putting a vowel in front
(ì-, a-), and once tone is stripped that vowel can't be told apart from the first
vowel of an unrelated word.

**Rule.** `matchedBy` and the claimed spelling travel with every synthesized
reciprocal. Doubt is judged on match quality *and* candidate count, so a pill can
carry "?" with nothing else to list. Loose derived-term claims go under
"Possibly derived from" and "Possibly used in". The quality report carries
`confidence` next to `effort`, and an easy win has to be both little work and
checkable. Ambiguity reports are built from exact matches only.

**Lives in.** `build/lib/relationships.mjs`, `public/entry-render.js`,
`build/lib/validator.mjs`.
**Learned in.** `35d739e`, `54f41ac`, `cc84b38`.

<a id="l15"></a>
### L15. A dialect synonym is not an alternative form

**Case.** An alt form says two spellings are the same word. A dialect synonym says
a variety uses a *different* word. Putting dialect terms in the alias index would
make a `derivedTerms` reference to `ulé` resolve to `ilé` and fabricate links.
Synthesizing `dialectOf` back-links on a bare spelling match produced 5,053
links, including `ò` as a dialect form of `wò`.

**Rule.** Dialect terms stay out of `spellingsForEntry` and get their own
lowest-priority search tier. A `dialectOf` reciprocal needs a unique alias hit
*and* gloss overlap (110 links). The homograph count staying at 1,579 was the
check that the alias index had been left alone.

**Lives in.** `build/lib/relationships.mjs` (`synthesizeDialectRelations`),
`build/lib/search-index.mjs` (`buildDialectTier`).
**Learned in.** `bbe582b`.

---

## C. How Kaikki reshapes Wiktionary

Kaikki (wiktextract) turns wikitext into JSON, and its choices decide what can
still be known downstream. The field-by-field version is in
[data-model.md](data-model.md).

<a id="l16"></a>
### L16. One page becomes many records, and their ids are fragile

**Case.** Kaikki writes one record per *(page, language, etymology section, part
of speech)*. Page `kọ` is seven records, and `de`'s "arrive" section is two, a
verb and a preposition, that share one `{{etymid}}`. A record's id is its first
sense's id: `en-<page title>-yo-<pos>-<8-character hash of that sense>`. So the
id changes when the first definition's wording changes ([L25](#l25)). And Kaikki
gives one rare spelling, `gọlọmiṣọ`, the same sense id on two different records,
so one silently overwrites the other.

**Rule.** Inside one build, the id is the key everything uses. Across builds it
is *evidence*, never identity ([L25](#l25)). An anchor can name several records
([L3](#l3)).

**Lives in.** kaikki-yoruba `src/lib/normalizer.mjs` (`deriveEntryId`),
`build/lib/continuity.mjs`.
**Learned in.** `7e2ede8`, `2390177`.

<a id="l17"></a>
### L17. Where a relation list lands is not where the editor put it

**Case.** Wiktionary hangs synonyms, derived terms and so on off individual
*definitions* at least as often as off the word as a whole. For a long time only
the entry-level lists were read. The sense-level lists turned out to be three
quarters of the relation data: 11,084 items, 6,064 of them synonyms. The visible
result was a Synonyms section that rendered on 2 of 6,272 entries and an
Antonyms section that never rendered at all.

And the level Kaikki assigns doesn't follow the wikitext. On page `kọ`, every
etymology has a `=====Derived terms=====` block in the same position. Kaikki
puts etymology 2's on the *record* (`derived`), because that part of speech has
two senses. It puts etymologies 1, 5, 6 and 7's on their *single sense*
(`senses[0].derived`). The editor wrote the same thing in every case.

**Rule.** Read both levels, with one field list (kaikki-yoruba's
`SENSE_RELATION_FIELD_NAMES`). Treat "on the record" and "on the only sense" as
the same claim when the source has one sense. Render sense-level relations with
the meaning they belong to: `sun` "to roast" and `sun` "to burn" have unrelated
synonym sets, and pooling them would claim *yan* means setting fires.

**Lives in.** kaikki-yoruba `src/lib/normalizer.mjs` (`SENSE_RELATION_FIELDS`),
`build/lib/relationships.mjs` (`SENSE_RELATION_FIELDS`), `public/entry-render.js`.
**Learned in.** `ef6f2a8`, `45aa47b`, `5f8f6a0`. The record-versus-sense split
was measured on page `kọ` while writing these docs.

<a id="l18"></a>
### L18. Kaikki's flattened tables can't be repaired, so read the source

**Case.** Kaikki expands `{{dialect synonyms}}` into a table, flattens it to
text, and emits every text run as a separate "synonym". Of the 57 entries with
entry-level synonyms, 55 were table dumps. Cells are glued together with an
arbitrary Wiktionary page title (`慵`, `SPACE SHUTTLE`, `IPSE DIXIT`) that changes
on every build. Heuristics such as `length > 50` or `contains ". "` missed 277
table items and deleted real content.

**Rule.** kaikki-yoruba reads `Module:dialect synonyms/yo/<word>` (Lua tables of
region to terms, about 140 pages) directly and attaches structured
`dialectSynonyms`. A relation list containing one of that table's own marker
strings is dropped whole. Character and length tests are reported as
diagnostics and never used as a drop rule.

**Lives in.** kaikki-yoruba `src/fetch-dialect-synonyms.mjs`,
`src/lib/dialectSynonyms.mjs`, `src/lib/relationDebris.mjs`.
**Learned in.** `bbe582b` and kaikki-yoruba `9c87759`.

<a id="l19"></a>
### L19. A template's arguments depend on which template it is

**Case.**

- `{{reduplication}}` takes **one** term: `|2=` the term, `|3=` display text,
  `|4=` or `|t=` a gloss. Read as a multi-term template, it lost 96 glosses on
  exactly the words where several roots compete, and `dáadáa` got a morpheme
  whose form was "to be good".
- `af`/`affix`/`prefix` were excluded on the theory that they only mark a bound
  prefix. In fact all 1,043 have two or more terms, often mixing `à-` with free
  words (`àmọ̀tẹ́kùn`).
- `tN` and `idN` count *content positions*, not raw argument numbers. In
  wikitext `id2` belongs to positional argument 3, because argument 1 is the
  language code.
- Cross-language templates (`cog`, `inh`, `bor`) carry glosses but never produce
  a Yorùbá morpheme. A check that ignored this flagged `ìgbá` because a Nupe
  cognate happens to be spelled like one of its parts (23 of 87 pages wrong).

**Rule.** Template-specific parsing lives in one place (kaikki-yoruba's
`extractEtymologyMorphemes`), and anchors are paired back to morphemes on
*(template name, form)* rather than by re-deriving the rules. Quality checks test
the *outcome* ("a meaning that was recorded never reached the entry"), not the
shape that caused it, so they clear themselves once the reading is fixed.

**Lives in.** kaikki-yoruba `src/lib/normalizer.mjs`; `build/lib/relationships.mjs`
(`anchorsForMorphemes`); `build/lib/validator.mjs` (`root-meaning-dropped`).
**Learned in.** `6eb87d7`, `8a1179f`, kaikki-yoruba `3c41511`.

<a id="l20"></a>
### L20. Some fields look like signals and aren't

**Case.**

- Kaikki's `_dis1` vector looks like disambiguation. It is all zeros on 2,611 of
  2,638 derived items, and where it isn't, the same vector repeats for every
  term on the page.
- kaikki-yoruba's morpheme resolver filters homographs on `canonicalForm.value`,
  which equals `forms.exact` for every entry. It narrows a candidate group in 0
  cases, so the apparent disambiguation was just the first candidate.
- Every `descendants` item is non-Yorùbá. Matching them against the Yorùbá index
  sent English *dodo* to eight `dòdò` homographs.
- `rawGlosses` repeats each gloss with a grammar prefix ("(transitive) to
  pull"). Indexed alongside `glosses`, it made "transitive" and "archaic"
  searchable as if they were meanings.
- Crude English stemming, and scoring the derived word's own gloss, resolved
  zero further groups.

**Rule.** Measure a field across the whole corpus before trusting it. Descendants
are never resolved against the Yorùbá index. Each meaning is indexed once, from
`glosses`.

**Lives in.** `build/lib/relationships.mjs`, `build/lib/search-index.mjs`.
**Learned in.** `2b9884e`, `1b43851`.

---

## D. The upstream contract

<a id="l21"></a>
### L21. An empty result is still valid, so assert floors

**Case.** kaikki-yoruba's sense-level relation work sat on an unmerged branch, so
no release carried it. The synonym tier, inherited English meanings and
`mentioned-words.json` all built to nothing, without an error, because an empty
tier is a valid tier. For as long as the README described those features in
detail, they were dark in production.

**Rule.** The build fails when something that should never be empty is empty.
There are assertions on sense relations, a floor of 5,000 entries (in
`refresh.yml`), a compressed-size budget per first-load file, a usable
building-block list, and every word the hand-written pages name still
existing. These are floors rather than exact counts, because Wiktionary gains
and loses data every week and only zero means something is broken.

**Lives in.** `build/normalize.mjs` (`assertSenseRelationsArePresent`,
`assertShippedSizes`), `build/lib/building-blocks.mjs`,
`.github/workflows/refresh.yml`.
**Learned in.** `dd7ed15`, `1ade6db`, `510efc8`.

<a id="l22"></a>
### L22. Parsing belongs upstream, and so does anything both consumers need

**Case.** yorubadict and `yoruba_student_dict_platform` each had their own Kaikki
parser, and both carried the same two bugs: `af`/`affix` were excluded, and one
bound prefix threw away a whole template. Two search engines also drifted into
different algorithms, so "child" was broken in both, in two different ways (#35
here, #3 there), and nothing compared them.

**Rule.** kaikki-yoruba owns parsing, normalization and morpheme extraction and
resolution. Grouping by decomposition (`analysis`) comes from there because
template boundaries are only visible during extraction, and re-deriving them here
would copy its rules. yorubadict owns resolving the other relation types,
synthesis, validation, search and addresses. The ranking is checked against a
fixture committed to *both* repos, which records the differences the two engines
are allowed to have.

**Lives in.** kaikki-yoruba `README.md`, `build/fixtures/search_agreement.json`,
`build/check-search-agreement.mjs`.
**Learned in.** `fcf2ec0`, `4ced5ac`, kaikki-yoruba `README.md`.

<a id="l23"></a>
### L23. Published data comes from a release, never from a local build

**Case.** A local-file build has no release tag or source date. The quality panel
then loses its "data last refreshed" line, and the committed artifacts stop
matching any release.

**Rule.** `public/data/*` and the ledger's automatic changes are committed by
`refresh.yml`, from the latest release. Feature commits leave generated data out.
`npm run build -- data/sample.entries.json` is for smoke tests only.

**Lives in.** `build/normalize.mjs`, `.github/workflows/refresh.yml`.
**Learned in.** `bbe582b`, `ef6f2a8`.

<a id="l24"></a>
### L24. Fetch the release without the GitHub API

**Case.** Resolving the latest release through `api.github.com` is
unauthenticated, limited to 60 requests an hour, and counted per IP. On
Cloudflare Pages that IP belongs to the whole build fleet. The deploy of
2026-09-09 lost that race and failed. A token would fix it, but a token belongs
to a person, isn't visible in the repo, and fails silently when it expires.

**Rule.** Fetch `/releases/latest/download/<asset>`, and read the tag off the
redirect from `/releases/latest`. Neither is rate-limited, so there is no
credential to keep. 5xx responses are retried three times.

**Lives in.** `build/lib/loadEntries.mjs`.
**Learned in.** `2e2dd31`, `e821b0d`, `846a761`.

---

## E. Identity and addresses

The state diagram is in [entry-identity.md](entry-identity.md).

<a id="l25"></a>
### L25. Kaikki ids break on ordinary edits, so match on all the evidence

**Case.** The id changes when a page moves, a part of speech is corrected, a
sense is added above the first or senses are reordered, a `{{senseid}}` is added,
or one word of the first definition is edited. Deleting "Èkìtì" from `ẹrẹja`'s
definition gave it a new id. The build-17 refresh moved ten live pages:
Wiktionary split the page `i` by language (five ids), corrected two parts of
speech, and re-hashed three. They went to 404 with nothing reporting it. No
better id fixes this, because an id built from the etymology number breaks on
every renumbering.

**Rule.** `continuity.mjs` pairs vanished records with arriving entries on every
signal: the old id among the new entry's sense ids (or the reverse), the hash
tail surviving a move, how much the definitions overlap, spelling, written form,
part of speech, page section. Id evidence is settled first and meaning second.
The two pronouns on `i` have near-identical definitions, and each had its own
hash intact. A pairing is automatic only if it is one-to-one. Anything less goes
to a person, and a pair a person rejected (`notSameAs`) is never offered again.

**Lives in.** `build/lib/continuity.mjs`, `build/lib/slugs.mjs`,
`tools/slugs/rekey.mjs`.
**Learned in.** `7e2ede8`, `2390177`. Replayed against every release: 12 of 12
renames matched.

<a id="l26"></a>
### L26. An address is a promise, so write it down

**Case.** The English half of an address used to be derived from the first
definition on every build. With a weekly upstream refresh, a Wiktionary editor
rewording one definition would move a page that was already indexed, silently,
in a commit that looks like a data refresh.

**Rule.** `data/url-slugs.json` records the word for each entry. The build reads
it and never writes it. A reviewed record that changes keeps its old address in
`retired`, and that becomes a 301. A `provisional` record can be replaced with no
redirect, because nobody ever had the link. The model that proposes words never
runs during `npm run build`. An address that moved because a model was asked
twice is a dead page.

**Lives in.** `data/url-slugs.json`, `build/lib/slugs.mjs`, `tools/slugs/`.
**Learned in.** `6283b6f`, `7549340` (three refreshes, 0 addresses moved).

<a id="l27"></a>
### L27. Never stop the refresh for an address question

**Case.** One new word upstream stopped a deploy, and it surfaced as a red
Cloudflare build, not as anything pointing at Wiktionary (`c341314`). Later, two
refreshes stopped and nobody noticed for a fortnight, because the tools
contradicted each other (`d7816ee`). A copy-paste slip fixed on Wiktionary
(`ẹni`'s pronoun headword had read `ọ̀wọn`) changed a spelling, and the build
refused builds 16 and 17 (`629b586`).

**Rule.** Every change the ledger can't settle by itself is served in a safe form
and listed for a person:

| Change | Served meanwhile as |
|---|---|
| New word | Rule-made address, provisional, kept out of the sitemap |
| Probable rename | 302 from the old address |
| Word gone | 302 to its spelling page, or `/?q=` if no word is spelled that way any more |
| Spelling changed | Stays at the old address |

All of it goes to one weekly pull request. The only thing that stops a build is a
*flood*: more than 2% of addresses unmatched at once, which means the id scheme
changed upstream and needs a programmer, not a sheet. Anyone who needs to act is
told through one issue or one PR, never through a build log.

**Lives in.** `build/lib/slugs.mjs` (`floodLimit`), `tools/slugs/changes.mjs`,
`.github/workflows/refresh.yml`, `.github/workflows/changes.yml`.
**Learned in.** `c341314`, `c1389c5`, `d7816ee`, `2390177`, `abe183c`.

<a id="l28"></a>
### L28. Name a spelling group together

**Case.** The address drops tone ([L12](#l12)), so the nine words spelled `gba`
share a first segment and only the English word tells them apart. Every address
collision ever measured was two entries inside one group. A numbered address
(`/o/him`, `/o/him-2`) tells a reader nothing.

**Rule.** Words are proposed one *spelling group* at a time and must all differ
from each other. An `{{etymid}}` a person chose on Wiktionary beats any rule or
model ("ache" where the rule said "pain"). The address word is chosen to *tell
entries apart*, not to summarize one, so it is distorted exactly where entries
compete ([L40](#l40)). The folding rule exists once, in `address.mjs`. A Python
copy would disagree silently, and an old copy turned `he/she/it` into `hesheit`,
which is now an etymid on en.wiktionary.

**Lives in.** `build/lib/address.mjs`, `tools/slugs/propose.py`,
`build/print-address-groups.mjs`.
**Learned in.** `6283b6f`, `tools/slugs/README.md`.

<a id="l29"></a>
### L29. Until the ledger is marked published, address changes mint no redirect

**Case.** `published` was still `false` a month after the addresses went live. In
that state `ledger.merge()` treats every change as a free replacement, so the
next move of a visited page would have broken its old link without a word.

**Rule.** `published: true` from the first deploy onward. Check it before
trusting that a rename made a 301.

**Lives in.** `data/url-slugs.json`, `tools/slugs/lib/ledger.py` (`merge`).
**Learned in.** `629b586`.

<a id="l30"></a>
### L30. The host's limits shape the address scheme

**Case.**

- `/gba/take` gave the dictionary all 4,343 top-level segments, and every future
  page would have had to negotiate with them.
- Flattening to `/yo/gba-take` fails because 576 spellings and 1,534 words
  contain hyphens.
- Cloudflare Pages caps static redirects at about 2,000, and 3,514
  single-word spellings needed forwarding.
- Writing `<path>/index.html` made every canonical URL a 308.
- Without a `404.html`, every typo answered 200 with the front page, which is a
  soft 404.

**Rule.**

- `/yo/<spelling>/<word>`, one reserved segment.
- One spelling, one word: a page that canonicalizes to the word and forwards,
  not a redirect.
- `take.html`, not `take/index.html`.
- A real `404.html`, and no catch-all rewrite.
- `check.py` caps retirements at 1,500.

**Lives in.** `build/lib/address.mjs`, `build/lib/prerender.mjs`,
`tools/slugs/check.py`.
**Learned in.** `6283b6f`, `2529639`, `70cb479`.

---

## F. Writing back to Wiktionary

<a id="l31"></a>
### L31. A machine never writes to Wiktionary unreviewed

**Case.** A wrong edit applied at scale by a machine damages the shared resource
this dictionary is built on. A missing pointer reads as a gap. A wrong pointer
reads as a fact, and other tools will believe it.

**Rule.** `/contribute` publishes text for a person to apply. `tools/wiktionary`
does one page per run and shows the exact diff under the heading it lands in. It
saves only on a typed confirmation and has no batch mode. `-always` is refused
unless combined with `-simulate`. When unsure, leave the line blank.

**Lives in.** `build/lib/wiktionary-tasks.mjs`, `tools/wiktionary/etymid.py`,
`tools/wiktionary/pointers.py`.
**Learned in.** `5c0b227`, `6c95e03`, `9f3b51e`, `b9d3c8e`.

<a id="l32"></a>
### L32. Read the names from the live page, never from our data

**Case.** Our snapshot proposed "build" for `kọ` etymology 2. A person reading
the evidence chose "teach". Nine pointers taken from our data would have been
born pointing at a name that doesn't exist. Our data also lags Wiktionary by up
to a week.

**Rule.** `pointers.py` fetches the parent page's names before proposing, and
refuses a worksheet that names anything else. Existing names are never
overwritten or normalized. Before the names are uploaded, the person's own
worksheet may stand in for them, but the build's `proposedValue` never does.

**Lives in.** `tools/wiktionary/pointers.py`, `tools/wiktionary/etymid.py`.
**Learned in.** `1c4f041`, `bff92aa`, `4292c42`.

<a id="l33"></a>
### L33. Edit at a person's pace, and stop on the first refusal

**Case.** At Pywikibot's default of 10 seconds between saves, en.wiktionary's
AbuseFilter 205 stopped a run after 8 of 17 edits and withheld the account's
`autoconfirmed` status. The tool carried on and logged six more hits in ninety
seconds.

**Rule.**

- `put_throttle = 60`.
- `AbuseFilterDisallowedError` quits the run immediately.
- Every save uses `bot=False, minor=False`. Help:Minor edit says adding content
  that could be disputed is not minor.
- Edit summaries start with the `/* Yoruba */` section and say
  "semi-automated", the term patrollers scan for.
- `account.py` shows rights and filter hits.

**Lives in.** `tools/wiktionary/` (`user-config.py.example`, `etymid.py`,
`pointers.py`, `account.py`).
**Learned in.** `e33a020`, `bcfd290`, `fb928f8`, `b3fa65e`, `3e71705`.

<a id="l34"></a>
### L34. Wikitext isn't laid out the way you'd expect

**Case.**

- `a` has no Yorùbá section on its own page. en.wiktionary moves smaller
  languages of a "mammoth page" to `a/languages M to Z`, and the `==More
  languages==` heading is generated, not written in the page.
- `extract_sections` splits at every heading level, so the definitions are in
  `====Verb====`, not in the etymology section.
- `káràkátà` needs `id2` and `id5` on one `{{com}}`. The second edit was matched
  against text that didn't yet contain the first, and the page saved
  half-written.
- Page `iro` has three etymologies that each take `id2`, and keying the
  worksheet on *(page, argument)* overwrote two answers with a blank.

**Rule.**

- Resolve the host page through the API.
- Read definitions across the whole etymology span.
- Rebuild the section from the accumulated replacements before each pointer.
- If any item can't be placed, write nothing to that page.
- Key worksheets on *(page, argument, component)*.
- An alignment gate checks each etymology number against our definitions before
  any write. It catches 112 of 113 pages renumbered by one; `eye` is the one it
  can't catch.

**Lives in.** `tools/wiktionary/lib/pages.py`, `lib/wikitext.py`,
`lib/align.py`, `pointers.py`.
**Learned in.** `6c95e03`, `8107b9a`, `3249b49`, `584f488`, `8cbed8e`.

<a id="l35"></a>
### L35. A name has rules beyond being unique

**Case.**

- `{{senseid}}` and `{{etymid}}` share one namespace per language section. `sun`
  etymology 2 is named "to roast, burn" because "to roast" and "to burn" were
  already senseids on that page.
- Apostrophes break link resolution in some browsers.
- On `{{af}}`/`{{compound}}`, the name is also written into the category the
  word is filed under, e.g. "Yoruba terms prefixed with a- (nominalizing
  prefix)".
- Renaming breaks every pointer silently.

**Rule.** Check names against both namespaces and refuse apostrophes. Read a
proposed name back as a category before settling on it. Choose names broad
enough to survive the section gaining a meaning. Spaces are fine.

**Lives in.** `tools/wiktionary/lib/wikitext.py` (`validate_name`),
`build/lib/wiktionary-tasks.mjs` (`proposeSlug`), `public/page-render.js`
(Contribute).
**Learned in.** `77081f5`, `8130753`, `989fb18`.

<a id="l36"></a>
### L36. The audit record has to be true

**Case.** `oldrevid` was read after the save, so the record claimed 91799252 →
91799252. The server diff came back empty because the legacy API format puts the
body under `compare['*']`, and reading the wrong key fails silently. A record
saying `realizedMatchesIntended: false` when the edit did match is worse than no
record.

**Rule.** Capture the old revision before saving. Request `formatversion=2` and
accept either key. Write records only for saves that happened.

**Lives in.** `tools/wiktionary/lib/record.py`, `tools/wiktionary/records/`.
**Learned in.** `7cd8838`, `8107b9a`.

<a id="l37"></a>
### L37. Credentials: a bot password is not a bot account

**Case.**

- Pywikibot picks the deprecated `action=login` whenever the password contains an
  `@`.
- The session cookie is named per user (`pywikibot-<user>.lwp`), so the first
  ignore pattern missed it.
- `PYWIKIBOT_DIR` set from the shell put a live credential at the repo root.
- `git add -A` once swept a real username into a tracked `.example`.
- Changing the account password silently disables every bot password on it.

**Rule.** Use a bot password with three grants: Basic, Edit existing pages, Edit
your watchlist. Ignore `tools/wiktionary/*.lwp`. The script sets `PYWIKIBOT_DIR`
itself. Stage files explicitly. If logins start failing, check
Special:BotPasswords first.

**Lives in.** `tools/wiktionary/README.md`, `.gitignore`, `tools/wiktionary/etymid.py`.
**Learned in.** `d5ba148`, `8973baf`, `3fda891`, `8122402`, `b2d9085`.

---

## G. Searching this data

<a id="l38"></a>
### L38. One document per gloss

**Case.** "child" put `ọmọ`, the word for child, at #35. BM25 divides by document
length, and every sense was pooled into one document, so a word was penalized for
having many meanings, which is to say for being important.

**Rule.** One document per gloss, and an entry scores as its *best* document.
Example translations are weighted 0.3.

**Lives in.** `build/lib/search-index.mjs`, `public/english-relevance.js`.
**Learned in.** `4ced5ac`.

<a id="l39"></a>
### L39. Adding documents moves every score, so freeze the statistics first

**Case.** Appending synonym-derived documents at weight *zero* still moved one
top result and pushed 25 entries into a top-ten slot across 400 queries, purely
because `avgDocLength` fell. Inherited text also earned the exact-clause bonus,
so `oṣù` ("month") beat the actual word for moon. The direction is easy to get
backwards: indexing the target's own definitions under the target adds nothing.

**Rule.** Corpus statistics are frozen before the inherited band. Inherited
documents never earn the exact-clause bonus, and the root bonus counts direct
matches only. Inheritance carries the *naming* meaning to the named word, goes one
level deep, and never runs in reverse. `check-search-agreement.mjs` asserts each
of these as arithmetic.

**Lives in.** `build/lib/search-index.mjs` (`senseSynonymData`),
`build/check-search-agreement.mjs`.
**Learned in.** `0f4b4d5`.

<a id="l40"></a>
### L40. A word chosen to tell entries apart distorts where they compete

**Case.** Using the address word as an additive bonus pushed `ilé` out of the top
three for "house": `ilé`'s word is "home", and its dialect variant `ulé`'s is
"house".

**Rule.** The address word is an ordinary low-weight document
(`SLUG_DOC_WEIGHT = 0.4`). Because an entry scores as its best document, it can
only lift an entry that had nothing better.

**Lives in.** `build/lib/search-index.mjs` (`distilledWordsByEntry`).
**Learned in.** `308be7f`.

<a id="l41"></a>
### L41. Check the ranking a reader gets, not a copy of it

**Case.** The tier merge lived inside `app.js`'s IIFE, so the checker could only
test the English scorer. A wrong claim about where `ojú` lands for "eye" survived
because of that.

**Rule.** `rankQuery` and the scorer live in `public/english-relevance.js`,
loaded unchanged by both the browser and Node. Run `npm run check:drift` around
any ranking change.

**Lives in.** `public/english-relevance.js`, `build/check-search-agreement.mjs`,
`build/check-search-drift.mjs`.
**Learned in.** `664bb78`, `308be7f`.

---

## H. Delivery

<a id="l42"></a>
### L42. Data and code ship as a matched pair

**Case.** `entries.json` and `app.js` change together (`analysis`, `chosenBy`,
`siblingEntryIds`). New code tolerates old data, and nothing guards the reverse.
The domain's Cloudflare Browser Cache TTL of 4 hours silently rewrote `max-age`
on JS and CSS but not on JSON, so `app.js` could be four hours stale against a
current dictionary.

**Rule.** `max-age=0, must-revalidate` on everything that isn't fingerprinted,
and the Cloudflare setting "Respect Existing Headers". The service worker's cache
is named after `data/version.json`'s build stamp, and the whole set is thrown
away when the stamp changes.

**Lives in.** `public/_headers`, `public/sw.js`, `build/normalize.mjs`.
**Learned in.** `ca4d518`, `1cf15e7`, `7e9c694`.

<a id="l43"></a>
### L43. Root every data URL

**Case.** `fetch('data/entries.json')` worked for a year because every page lived
at `/`. Under path routing, `/yo/gba/take` asked for `/yo/gba/data/entries.json`
and got HTML. The test stub erased the one difference that mattered.

**Rule.** Data URLs start with `/`. Tests scan the source for unrooted ones, and
the fetch stub resolves against `location.pathname`.

**Lives in.** `public/app.js`, `test/app-boot.test.mjs`.
**Learned in.** `5875d01`, `6082766`.

<a id="l44"></a>
### L44. Yorùbá needs the "vietnamese" font subset, and IPA needs its own font

**Case.** latin-ext stops at U+1E9F, which skips `ẹ` (U+1EB9), `ọ` (U+1ECD) and
the combining tone marks. Those are in the subset Google labels "vietnamese".
`ẹ́` has no precomposed form. IBM Plex Mono has no IPA block, so `ɔ` and `ɛ` fell
back to whatever the device had. `qlmanage` doesn't stack combining marks, so the
share card can't print "Sọ̀rọ̀".

**Rule.** Subsets latin + latin-ext + vietnamese. DejaVu Sans Mono for IPA,
subset to whole ranges rather than to today's characters, because the data
refreshes weekly.

**Lives in.** `public/style.css`, `public/fonts/`, `build/assets/`.
**Learned in.** `156fcd3`, `591a03c`, `37a40ac`.

<a id="l45"></a>
### L45. The paint comes before the dictionary

**Case.** Re-routing after the dictionary loaded destroyed and repainted the
welcome text, and LCP was recorded at 14 s. Later, a service worker registration
crossed in front of the first paint and turned the margin into a coin flip.

**Rule.** The dictionary download, the service worker and analytics all wait on
`afterPaint()`, which watches the largest-contentful-paint entry.
`test/paint-budget.test.mjs` runs in a real browser and guards the margin.
Measure against the deployed site, because Lighthouse doesn't throttle localhost.

**Lives in.** `public/app.js`, `test/paint-budget.test.mjs`, `tools/trace/`.
**Learned in.** `9b7c7a6`, `7b1fe58`, `31b29b8`, `0192973`.

---

<a id="by-file"></a>
## Index: from a file to its lessons

Before changing one of these files, read the lessons listed against it.

| File | Lessons |
|---|---|
| `build/lib/loadEntries.mjs` | [L23](#l23), [L24](#l24) |
| `build/lib/orthography.mjs` | [L2](#l2), [L12](#l12) |
| `build/lib/relationships.mjs` | [L1](#l1), [L2](#l2), [L3](#l3), [L5](#l5), [L8](#l8), [L9](#l9), [L12](#l12), [L13](#l13), [L14](#l14), [L15](#l15), [L17](#l17), [L19](#l19), [L20](#l20) |
| `build/lib/validator.mjs` | [L4](#l4), [L11](#l11), [L14](#l14), [L19](#l19) |
| `build/lib/wiktionary-tasks.mjs` | [L2](#l2), [L4](#l4), [L6](#l6), [L7](#l7), [L10](#l10), [L31](#l31), [L35](#l35) |
| `build/lib/search-index.mjs` | [L15](#l15), [L20](#l20), [L38](#l38), [L39](#l39), [L40](#l40) |
| `build/lib/continuity.mjs` | [L16](#l16), [L25](#l25) |
| `build/lib/slugs.mjs` | [L25](#l25), [L26](#l26), [L27](#l27) |
| `build/lib/address.mjs` | [L12](#l12), [L28](#l28), [L30](#l30) |
| `build/lib/prerender.mjs` | [L30](#l30) |
| `build/lib/building-blocks.mjs` | [L1](#l1), [L21](#l21) |
| `build/normalize.mjs` | [L21](#l21), [L23](#l23), [L42](#l42) |
| `public/entry-render.js` | [L8](#l8), [L14](#l14), [L17](#l17) |
| `public/english-relevance.js` | [L38](#l38), [L41](#l41) |
| `public/app.js` | [L43](#l43), [L45](#l45) |
| `public/_headers`, `public/sw.js` | [L42](#l42) |
| `public/style.css` | [L44](#l44) |
| `data/url-slugs.json` | [L26](#l26), [L29](#l29) |
| `tools/slugs/*` | [L25](#l25)–[L30](#l30) |
| `tools/wiktionary/*` | [L7](#l7), [L31](#l31)–[L37](#l37) |
| `.github/workflows/refresh.yml`, `changes.yml` | [L21](#l21), [L23](#l23), [L27](#l27) |
| kaikki-yoruba `src/lib/normalizer.mjs` | [L16](#l16), [L17](#l17), [L19](#l19), [L22](#l22) |
| kaikki-yoruba `src/lib/morphemeResolution.mjs` | [L8](#l8), [L20](#l20) |
| kaikki-yoruba `src/lib/dialectSynonyms.mjs`, `relationDebris.mjs` | [L18](#l18) |
