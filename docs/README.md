# How this dictionary works

Documents for anyone changing this codebase, or trying to understand why it does
what it does. The main [README](../README.md) covers features in depth. These
documents cover structure, data and history.

## Read in this order

| | Document | Answers |
|---|---|---|
| 1 | [lessons.md](lessons.md) | What went wrong, what the code does about it now, and where. **Everything else cites it** |
| 2 | [data-model.md](data-model.md) | How a word is represented in Wiktionary, Kaikki, kaikki-yoruba and here, field by field, and **which facts the source never states** (the reason for most of the guessing logic) |
| 3 | [context-and-data-flow.md](context-and-data-flow.md) | Which systems surround this repo, and the path a fact takes to the screen |
| 4 | [integrations.md](integrations.md) | Each external system's contract, cadence, auth and failure mode |
| 5 | [entry-identity.md](entry-identity.md) | Why an entry's id isn't stable, and the life of an address |
| 6 | [weekly-refresh.md](weekly-refresh.md) | What happens every Monday, as a sequence |
| 7 | [containers.md](containers.md) | What runs where, and which code is shared on purpose |
| 8 | [decisions.md](decisions.md) | The choices made among alternatives, and what they cost |
| 9 | [runbook.md](runbook.md) | What to do when the issue opens, a deploy fails, a link breaks… |
| — | [glossary.md](glossary.md) | Words this codebase uses in a specific sense |

Tool-specific guides stay next to their tools:
[tools/slugs/README.md](../tools/slugs/README.md) (addresses, the weekly sheet)
and [tools/wiktionary/README.md](../tools/wiktionary/README.md) (writing to
Wiktionary).

## How the documents connect

Each subtle point is written down **once**, as a numbered lesson. Everything
else refers to it:

```mermaid
flowchart LR
  L[("lessons.md<br/>L1…L45")]
  D["data-model.md<br/>gaps G1…G12"] --> L
  C["context & data flow<br/>edge labels"] --> L
  I["integrations.md"] --> L
  E["entry-identity.md"] --> L
  W["weekly-refresh.md"] --> L
  A["decisions.md<br/>ADR-1…13"] --> L
  R["runbook.md"] --> L
  L -- "Lives in: …" --> code["source files"]
  L -- "Learned in: …" --> git["commits"]
  L -- "index by file" --> code
```

So any level of abstraction leads back to the concrete case. A diagram edge in
the data flow carries `L14`. L14 is `ilé` showing "derived from lè, le, lé" and
what `matchedBy` now does about it. L14's "Lives in" names
`build/lib/relationships.mjs`, and the [index at the end of
lessons.md](lessons.md#by-file) runs back the other way, from a file to the
lessons it carries.

## Keeping it true

- **When you learn something the hard way, add a lesson.** Use the next number
  (L46…) and give it a case, a rule, the files and the commit. Cite it from the
  diagram or table where it applies.
- **Cite lessons where the rule lives.** A comment like `// L13: case must agree
  in the fallback tiers` next to the code, and `(L13)` in a commit message. The
  numbers never change, so these references don't rot.
- **When a lesson stops being true, strike it through and say why.** Don't
  delete or renumber it.
- **Measurements are dated.** Figures in these documents are from build-17
  (2026-09-21) or from upstream data fetched on 2026-10-17, unless they say
  otherwise. They drift weekly. The rules shouldn't.
- **Diagrams are Mermaid**, so they render on GitHub and change in the same pull
  request as the code they describe.
