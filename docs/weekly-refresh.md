# The weekly refresh

What happens every Monday, in order, across three systems, and where a person is involved. For what to *do* when something goes wrong, see [runbook.md](runbook.md). For the address decisions on the sheet, see [entry-identity.md](entry-identity.md).

Times are UTC. The two workflows are `.github/workflows/refresh.yml` here and `.github/workflows/refresh.yml` in kaikki-yoruba.

```mermaid
sequenceDiagram
  autonumber
  participant W as Wiktionary
  participant KY as kaikki-yoruba<br/>(Actions, Mon 06:00)
  participant R as yorubadict refresh.yml<br/>(Actions, Mon 09:00)
  participant G as GitHub<br/>(repo, PR, issue)
  participant P as Maintainer
  participant C as changes.yml
  participant CF as Cloudflare Pages

  Note over W: editors change pages all week
  KY->>W: GET monthly dump + daily change files (to noon Sunday)
  KY->>KY: read every Yorùbá section with wiktextract<br/>(suspicious or unreadable pages: last good version)
  KY->>KY: normalize, morphemes, usedInCompounds, dialects
  KY->>KY: carry ids forward from the last release<br/>16 content counts against the last release
  KY->>G: publish Release build-N (entries.json, metadata.json, dialect-synonyms.json)

  R->>G: GET /releases/latest/download/entries.json (redirect, not API · L24)
  R->>R: build/normalize.mjs stages 1–5<br/>continuity + ledger: serve every change safely (L25 L27)<br/>floors + size budgets (L21)
  alt flood of unmatched addresses, or another build failure
    R->>G: issue "Dictionary refresh needs you"
  else build ok
    R->>R: tools/slugs/rekey.mjs (write automatic matches into ledger)
    R->>R: npm test · check:search · check.py · entry count ≥ 5000
    R->>G: commit "Refresh data from … build-N" (public/data, ledger, history)
    G->>CF: push to main
    CF->>G: GET latest release (again)
    CF->>CF: npm run build → pages, deploy
    opt anything to settle
      R->>G: push branch dictionary-changes with tools/slugs/changes.md
      R->>G: open PR "Dictionary changes" (or put a compare link on the issue)
    end
  end

  P->>G: edit changes.md in the PR
  G->>C: pull_request event
  C->>C: changes.mjs apply in the runner's checkout + check.py (nothing committed)
  C->>G: comment ✓ "merging will do exactly this" / ✗ what to fix
  P->>G: merge
  G->>C: push to main touching changes.md
  C->>G: commit "Apply the reviewed dictionary changes" (ledger), delete sheet
  G->>CF: push to main → rebuild with the settled addresses
```

## Step notes

| Step | What can go wrong | What happens | Lessons |
|---|---|---|---|
| Reading Wiktionary | A dump file missing or late, a template broken everywhere, an extraction failure | kaikki-yoruba's run stops, **no release is published**, and an issue opens there. Our refresh rebuilds the old release, finds nothing changed, and commits nothing | [integrations](integrations.md#kaikki) |
| Release fetch | GitHub error | A 5xx gets up to three attempts in all (5 s and 10 s apart); any other error fails at once. Then the job fails and the issue opens | [L24](lessons.md#l24) |
| Relationships | An upstream field disappears | Floors fail the build (`assertSenseRelationsArePresent`) instead of shipping empty features | [L21](lessons.md#l21) |
| Addresses | New words, renames, removals, respellings | Served safely and listed. The build stops only on a flood or a ledger contradiction | [L25](lessons.md#l25)–[L27](lessons.md#l27) |
| Hand-written pages | A word a page links to by id has gone | Build fails on the real build (warns on a local file) | [L21](lessons.md#l21) |
| Size budgets | `entries.json` > 1,000 KB or `search-index.json` > 650 KB brotli | Build fails, naming both fixes. The summary warns first, at 950 and 620 | [L21](lessons.md#l21) |
| Tests and checks | Resolution logic or ranking regressed | Job fails before committing; issue opens | [L41](lessons.md#l41) |
| Entry count | Fewer than 5,000 | Refuses to commit | [L21](lessons.md#l21) |
| Opening the PR | Actions not allowed to open PRs | Branch pushed anyway; the issue gets a compare link | [integrations](integrations.md#github) |
| While a PR is open | A later week has changes | Waits. The open sheet isn't replaced; next week's sheet is computed from the ledger as it then stands | [L27](lessons.md#l27) |
| Cloudflare build | Release fetch fails at deploy | Deploy fails; site stays on the previous version | [L23](lessons.md#l23) |

## Who is told what, and where

| Situation | Signal | Where |
|---|---|---|
| Nothing changed | No commit | Actions log only |
| Data changed, addresses settled themselves | Refresh commit | `git log` |
| Something needs a person's judgement | **"Dictionary changes" PR** | Pull requests |
| Refresh stopped (test, ranking, ledger, download, flood) | **"Dictionary refresh needs you" issue**, updated each week, closed automatically when a run needs nothing | Issues |
| Build summary | `build/refresh-summary.md` → the run's page | Actions run summary, and a comment on the "Dictionary changes" PR when one is open |
| How much of a round of edits arrived, and likely slips in it | Scorecard against the last release (`data/scorecard.json`), and "Worth a look": words entered twice, links to a missing etymology name, etymologies whose tone differs from the word they name, new addresses that came out badly | Same summary. Never opens the issue or stops a build |

The refresh rarely fails, so its log is rarely read. Anything that needs a person goes to the issue or the PR as well as the log ([L27](lessons.md#l27)). The issue was added after two refreshes stopped for two weeks without anyone noticing.
