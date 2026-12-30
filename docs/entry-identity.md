# Entry identity and the life of an address

Wiktionary has no stable identifier for a word. This document explains how the dictionary keeps one anyway: what identifies an entry at each layer, what breaks each identifier, and the states an address passes through as Wiktionary changes.

The rules come from [L16](lessons.md#l16) and [L25](lessons.md#l25)–[L30](lessons.md#l30). The code is `build/lib/continuity.mjs`, `build/lib/slugs.mjs`, `tools/slugs/lib/changes.mjs` and `tools/slugs/rekey.mjs`. For week-to-week operation, see [tools/slugs/README.md](../tools/slugs/README.md).

---

## Three identifiers, three owners

| Identifier | Example | Owned by | Stable across… | Changes when… |
|---|---|---|---|---|
| Page + section position | page `kọ`, `===Etymology 5===`, `====Verb====` | Wiktionary editors | Nothing guaranteed | An etymology is added or reordered (renumbering), a POS is corrected, or a page is split or moved |
| Kaikki id | `en-kọ-yo-verb-GyIdbR6y` | wiktextract (hash), kaikki-yoruba (takes the first sense) | One build | **The first sense's text changes**, a page moves or splits, a POS is corrected, a sense is added above the first, a `{{senseid}}` is added ([L25](lessons.md#l25)) |
| Address | `/yo/ko/write` | **This repo** (`data/url-slugs.json`) | Indefinitely. That is its purpose ([L26](lessons.md#l26)) | Only by a person's decision on the weekly sheet. Afterwards the old address returns 301 |

The id is usually `en-<page title>-yo-<pos>-<8-character hash>`, or ends `-yo:<name>` when the first sense has a `{{senseid}}`. The hash tail (`GyIdbR6y`) usually survives a page move or a POS correction, and the whole id survives as a *sense* id when senses are added or removed below it. The matcher uses both facts as evidence.

Since December 30, 2026 kaikki-yoruba gives an entry back its old id when an edit changed only one thing about it ([ADR-14](decisions.md#adr-14)), so most of these edits no longer reach this repo as a new id. What follows is for the rest.

**No more stable id is available.** An id built from the etymology number changes on every renumbering. One built from the spelling can't tell `kọ` "write" from `kọ` "stub". So identity across weeks is *decided*, from evidence, on every build ([G10](data-model.md#the-gaps)).

Real cases:

| What changed on Wiktionary | Effect on the id |
|---|---|
| "Èkìtì" deleted from `ẹrẹja`'s definition | New hash, so a new id |
| Page `i` split by language | Five ids renamed (build-17) |
| Two parts of speech corrected | New ids, same hash tail |
| `ẹni`'s pronoun headword template removed (it had read `ọ̀wọn`) | Same id; the **spelling** changed from `owon` to `eni` |
| `Okù`'s first sense deleted | Id survived via another sense; the address word "contextually" no longer fits |

---

## How a vanished id is matched to an arriving one

Every build compares *orphans* (ledger records whose id is gone) with *arrivals* (entries with no ledger record), using snapshots of what each orphan used to say (`data/address-history.json`, or last week's `entries.json`).

```mermaid
flowchart TD
  start(["orphan × arrival pair"]) --> rejected{"person said<br/>not the same?<br/>(notSameAs)"}
  rejected -- yes --> skip["never offered again"]
  rejected -- no --> strong{"id evidence?<br/>old id among new sense ids,<br/>or the reverse,<br/>or same hash tail"}
  strong -- yes --> auto["automatic"]
  strong -- no --> sameish{"same spelling + POS<br/>and definitions overlap ≥ 0.7?"}
  sameish -- yes --> auto
  sameish -- no --> partial{"same spelling and (same POS, same written<br/>form, or overlap ≥ 0.3)<br/>or overlap ≥ 0.8 anywhere?"}
  partial -- yes --> probable["probable<br/>(a person decides)"]
  partial -- no --> none["no match"]
  auto --> one{"one-to-one?<br/>id-evidence pairs settled first,<br/>then meaning pairs"}
  one -- yes --> moved["kept its address"]
  one -- no --> probable
```

Overlap is *coverage*, not Jaccard: the share of the smaller definition set's words found in the larger. The most common edit adds to a definition ("musket, rifle" became "musket, rifle, Dane gun"), and that is still the same word. Id evidence is settled before meaning because the two pronouns on `i` have near-identical definitions; on meaning alone each matched either, while each still had its own hash ([L25](lessons.md#l25)).

**Flood stop.** If more than `max(25, 2% of records)` addresses are unmatched or only probably matched in one build, the build stops. That many changes at once means the id scheme changed upstream, and needs a programmer ([L27](lessons.md#l27)).

---

## The life of an address

States of one ledger record and the page it serves. "Sheet" means the weekly "Dictionary changes" pull request (`tools/slugs/changes.md`). Each item type on the sheet is named in capitals.

```mermaid
stateDiagram-v2
  direction LR

  [*] --> Newcomer: new id, no record,<br/>no clear match

  state "Newcomer<br/>rule- or etymid-made address<br/>served · not in sitemap<br/>sheet: NEW WORD" as Newcomer
  state "Named<br/>source hand/model/etymid/rule<br/>in sitemap" as Named
  state "Deferred<br/>provisional + deferred<br/>served · not in sitemap<br/>not asked again" as Deferred
  state "Matched<br/>record moved to new id<br/>(formerly, review)<br/>sheet: MATCHED" as Matched
  state "Probable rename<br/>old address 302 → new entry<br/>new entry is a Newcomer<br/>sheet: NEW WORD, same as prefilled" as Probable
  state "Left<br/>302 → spelling page,<br/>or /?q= if none<br/>sheet: WORD LEFT" as Left
  state "Gone<br/>keeps its 302<br/>off the sheet" as Gone
  state "Spelling drifted<br/>served at OLD spelling<br/>sheet: SPELLING CHANGED" as Drifted
  state "Word may not fit<br/>sheet: WORD MAY NOT FIT" as Unfit

  Newcomer --> Named: word: … merged
  Newcomer --> Deferred: both lines emptied, merged
  Newcomer --> Named: same as: old address<br/>(record moves over, formerly)

  Named --> Matched: id changed, automatic match<br/>(rekey.mjs in the refresh commit)
  Matched --> Named: same word: yes / left empty
  Matched --> Newcomer: same word: no<br/>(undone, notSameAs)
  Matched --> Unfit: meaning changed

  Named --> Probable: id changed, partial evidence
  Probable --> Named: same as: confirmed

  Named --> Left: id gone, nothing matches
  Left --> Gone: gone: yes
  Left --> Named: a later arrival given same as

  Named --> Drifted: spelling changed upstream
  Drifted --> Named: move: yes<br/>(old address → retired, 301)

  Unfit --> Named: word: changed<br/>(old address → retired, 301)
```

What each state means for someone holding the old link:

| State | The old link… | In sitemap? | Waiting on |
|---|---|---|---|
| Named | Works | Yes | — |
| Newcomer | (there is no old link) | **No**, because the name is a placeholder | A word on the sheet |
| Deferred | (the rule-made link works) | No | Nothing. Used for a page awaiting deletion on Wiktionary (e.g. the capital-I `Iyalaṣẹ` duplicate) |
| Matched | Works, same address | Yes | A person to check it |
| Probable rename | **302** to the likely new entry | Old: no; new: no until named | `same as:` |
| Left | **302** to `/yo/<spelling>`, or `/?q=<word>` | No | `gone: yes`, or a later match |
| Gone | **302**, indefinitely | No | — |
| Spelling drifted | Works at the old spelling | Yes | `move: yes` |
| Word may not fit | Works | Yes | A new word, or nothing |

Rules that apply across states:

- **A 301 is created only once the ledger is `published`** ([L29](lessons.md#l29)). On the sheet, a confirmed move or rename puts the old `[spelling, word]` into `retired`, and `prerender.mjs` writes it into `_redirects`. `ledger.py` (`merge`) applies the same check and also exempts provisional records, since filling in a placeholder isn't a move.
- **A 302 means "this may point somewhere else next week".** It is used for every address waiting on a person, so nothing is cached as permanent.
- **An empty line on the sheet waits.** Items are computed from the ledger as it stands, not as events, so leaving one for a week loses nothing.
- **Contradictions are refused as a whole.** For example, the same address given as `same as` for two new words, or marked both `gone` and `same as`. The check on the PR says why, and nothing is applied until it's fixed.
- **The build never writes the ledger.** Automatic matches are written by `rekey.mjs` in the refresh job, and decisions by `changes.yml` on merge. The build only *serves* the safe form ([L26](lessons.md#l26)).

One inconsistency: `slugs.mjs` keeps newcomers and `deferred` records out of the sitemap, but a ledger record marked `provisional` **without** `deferred` is listed. The weekly flow never writes that combination, but `tools/slugs/seed.py`'s rule-made fallback can. At build-20 no such record exists.
