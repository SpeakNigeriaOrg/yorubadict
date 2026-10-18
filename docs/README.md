# How yorubadict works

**yorubadict.com is a free Yorùbá–English dictionary that shows how Yorùbá builds words from other words.** Speak Nigeria, a nonprofit, runs it, and every entry comes from Wiktionary. These documents are for anyone joining the project: what the site does, how the data reaches it, why the code is built the way it is, and which parts break easily. They assume no knowledge of Yorùbá, Wiktionary or our repos.

## The project in one picture

```mermaid
flowchart LR
  W["Wiktionary<br/>volunteers write entries"] --> K["Kaikki<br/>converts Wiktionary to JSON"]
  K --> KY["kaikki-yoruba<br/>our repo: normalizes the Yorùbá records,<br/>weekly release"]
  KY --> YD["yorubadict<br/>this repo: links words,<br/>builds the site"]
  YD --> R(["Readers at yorubadict.com"])
  YD -. "gaps listed on /contribute" .-> W
```

We hold no words of our own. A fix to a definition is made on Wiktionary and reaches the site about a week later. Most of the code exists because Wiktionary records which *spelling* a word is built from, while a dictionary page needs to know which *meaning*. The [Primer](primer.md) explains the difference, and [data-model.md](data-model.md#the-gaps) lists each case.

## How to read these documents

| Group | Documents | When to read |
|---|---|---|
| **Start here** | [Primer](primer.md), [Product tour](product-tour.md), [Getting started](getting-started.md) | Day one, in order. About 30 minutes |
| **How it works** | [Context and data flow](context-and-data-flow.md), [Data model](data-model.md), [Weekly refresh](weekly-refresh.md), [Containers](containers.md), [Entry identity](entry-identity.md), [Decisions](decisions.md) | First week, in order |
| **Reference** | [Lessons](lessons.md), [Glossary](glossary.md), [Integrations](integrations.md), [Runbook](runbook.md) | As needed. Before changing a file, look it up in the [Lessons index](lessons.md#by-file) |
| **Current state** | [Testing](testing.md), [Candidate revisions](revisions.md) | Dated snapshots of what is tested and what could change. They go out of date |

Three kinds of numbered reference appear throughout:

- **L1–L45** are **lessons**: recorded failures, each with the rule adopted and the files that hold it ([lessons.md](lessons.md)).
- **G1–G12** are **gaps**: facts the dictionary needs that Wiktionary doesn't state ([data-model.md](data-model.md#the-gaps)).
- **ADR-1–13** are **decisions**: choices among alternatives, and what they cost ([decisions.md](decisions.md)).

Tool guides are kept next to their tools: [tools/slugs/README.md](../tools/slugs/README.md) (addresses, the weekly sheet) and [tools/wiktionary/README.md](../tools/wiktionary/README.md) (writing to Wiktionary). A shared, commentable copy of these documents is in a Claude Docs artifact, "How yorubadict works", with one tab per file; this folder is the source of truth.

## Keeping it accurate

- **When you find and fix a failure, add a lesson** with the next number (L46…): the case, the rule, the files and the commit. Numbers don't change, so a code comment like `// L13` or a commit message citing `(L13)` stays valid.
- **When a lesson stops being true, strike it through and say why.** Don't delete or renumber it.
- **Measurements are dated.** Figures are from build-17 to build-20 (September–October 2026) unless stated otherwise.
- **Check claims against code, not comments.** A review of these documents found comments and READMEs that no longer matched the code (for example the Wiktionary tool's throttle).
- **Diagrams are Mermaid**, so they render on GitHub and change in the same pull request as the code they describe.
