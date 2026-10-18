# Primer: Yorùbá spelling and Wiktionary pages

The other documents assume three things: how Yorùbá is spelled, how a Wiktionary page is laid out, and the templates editors use to record what a word is built from. This page covers them. No Yorùbá is needed to follow it. Every example is a real word from the dictionary.

## Yorùbá spelling: marks that change the word

Yorùbá writes two kinds of mark on its letters, and both change which word is written.

- **Tone marks** show pitch. A grave accent is a low tone (`à`), an acute is a high tone (`á`), and a vowel with no mark is usually mid. `gbà` "to accept" and `gbá` "to hit" are different words.
- **Underdots** mark different letters: `ẹ` and `ọ` are vowels distinct from `e` and `o`, and `ṣ` is "sh". `ilẹ̀` (land) and `ilé` (house) differ by an underdot and a tone.

A letter can carry both: `ẹ́` is `ẹ` plus a high tone. Unicode has no single character for it, so it is stored as two, which is why the code normalizes strings before comparing them.

Three consequences for the code:

| | What it means here |
|---|---|
| **The same letters can be several words** | Eight different words are spelled `gba` once marks are removed (three `gbà`, five `gbá`). Each is its own entry. An entry page lists the others with identical marks; the page `/yo/gba` lists all eight |
| **People often type without marks** | Search ignores marks, so `gba` finds all eight. Exact spellings rank first |
| **Matching without marks is a guess** | When a reference matches only after marks are removed, the code records that, and the page shows it ([L14](lessons.md#l14)) |

The code keeps three forms of every word: **exact** (`ilẹ̀`), **tone-insensitive** (`ilẹ`), and **orthography-insensitive**, with no marks (`ile`).

## How a Wiktionary page is laid out

English Wiktionary (en.wiktionary.org) is a dictionary of all languages, written in English by volunteers. Each page is plain text in a markup called **wikitext**, where `=` signs mark headings. The nesting is:

1. **Page**: titled by spelling. For Yorùbá the title keeps underdots but **drops tone marks** (pages for single letters and diacritics are the exception), so page `kọ` holds `kọ`, `kọ́` and `kọ̀` together.
2. **Language section** (`==Yoruba==`): one page can hold many languages. Page `kọ` also has a Gun section.
3. **Etymology section** (`===Etymology 2===`): one per distinct origin. Unrelated words with the same spelling get separate sections. Page `kọ` has seven.
4. **Part of speech** (`====Verb====`): the headword line gives the word with its tones, followed by numbered definitions.
5. **Definitions** (`#` lines), with lists such as Derived terms or Synonyms under them.

Etymology 2 of page `kọ`, abridged:

```wikitext
==Yoruba==

===Etymology 2===
{{etymid|yo|teach}}

====Verb====
{{yo-pos|verb|kọ́}}

# to [[build]], [[construct]]
# to [[learn]], [[teach]], [[instruct]], [[acquire]]

=====Derived terms=====
{{col3|yo
|olùkọ́ <t:teacher>
|ẹ̀kọ́ <t:teaching>
}}
```

This says: on page `kọ`, the second unrelated word is the verb `kọ́`, meaning "to build" and "to teach", and `olùkọ́` (teacher) is built from it. Each `{{…}}` is a **template**, described next.

**One page is not one word.** Code that treats the page title as the word can't tell the seven words on page `kọ` apart, and that mistake caused several recorded bugs ([L2](lessons.md#l2), [L7](lessons.md#l7)).

## Templates: how editors record what a word is built from

A template is `{{name|argument|argument|key=value}}`. Wiktionary renders it as text, but the arguments are structured data, and this dictionary reads them. It uses four:

| Template | Says | Example |
|---|---|---|
| `{{yo-pos\|verb\|kọ́}}` | The word as written, with tones | `kọ́`, a verb |
| `{{af\|yo\|…}}` (also `{{compound}}`) | This word is built from these parts | below |
| `{{etymid\|yo\|write}}` | A **name** for this etymology section, so other pages can point at it | `write` |
| `{{col3\|yo\|…}}` under Derived terms | These words are built from this one | `olùkọ́`, `ẹ̀kọ́` |

The word `àkọtọ́` ("orthography") has this etymology:

```wikitext
{{af|yo|à-|kọ|tọ́|t1=nominalizing prefix|t2=to write|id2=write|t3=to be correct}}
```

| Part | Means |
|---|---|
| `yo` | The language: Yorùbá |
| `à-`, `kọ`, `tọ́` | The parts, in order. `à-` ends in a hyphen, so it is a prefix, not a word |
| `t1=`, `t2=`, `t3=` | What each part means here: "to write" for part 2 |
| `id2=write` | Part 2 is the section on page `kọ` named `write` by `{{etymid}}`. This is an **anchor** |

`kọ` without a tone mark is three different verbs: "to write", "to stub" and "to recite". The spelling alone can't say which one `àkọtọ́` is built from. `t2=to write` lets the code compare meanings and choose. `id2=write` names the section directly.

**Most compounds have no anchor.** The code then infers the meaning from what the template records, and the page marks the result as a guess. [data-model.md](data-model.md#the-gaps) lists each kind of gap. Lessons [L1–L11](lessons.md#a-what-a-reference-does-not-say) record the wrong inferences found and the rule adopted for each.

## What happens to a page next

A Wiktionary edit reaches the site through three systems, about a week later:

1. **Kaikki** (kaikki.org) runs a program called wiktextract over Wiktionary and publishes one JSON record per *page × etymology section × part of speech*. Page `kọ` becomes seven records.
2. **kaikki-yoruba** (our repo) downloads the Yorùbá records every Monday, converts them to one consistent shape, extracts each word's parts, and publishes a release.
3. **yorubadict** (this repo) downloads that release, decides which entry and which meaning each reference points at, gives each word a permanent web address, and builds the site.

[context-and-data-flow.md](context-and-data-flow.md) draws this. [data-model.md](data-model.md) follows `àkọtọ́` through all four layers, field by field.
