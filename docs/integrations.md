# Integrations

One row per external system: what we take from it or send to it, on what terms, and what happens when it changes or fails. Rows are ordered by how much of the dictionary depends on them. The sections below the table cover what doesn't fit in a cell.

Lessons are cited as L-numbers; see [lessons.md](lessons.md). For data shapes, see [data-model.md](data-model.md). For where each one sits, see [context-and-data-flow.md](context-and-data-flow.md).

| System | Direction | What | Auth | Schedule | Owner | If it changes or fails | How we find out | Lessons |
|---|---|---|---|---|---|---|---|---|
| **en.wiktionary.org** (read, through its dumps) | in | All dictionary content | — | Continuous | Wiktionary community | Content changes every week; structural changes (page splits, renamed templates) change ids and fields | Weekly sheet; quality report; [L21](lessons.md#l21) floors | [L2](lessons.md#l2), [L16](lessons.md#l16)–[L19](lessons.md#l19), [L25](lessons.md#l25) |
| **dumps.wikimedia.org** | in, to kaikki-yoruba | The monthly dump of English Wiktionary, and one file a day of everything edited since | None | Monthly and daily; fetched Mon 06:00 UTC | Wikimedia | Files renamed, late or missing | The run fails if a day is missing or the newest edit is over 4 days old, and opens an issue in kaikki-yoruba | [L18](lessons.md#l18)–[L20](lessons.md#l20) |
| **wiktextract** | in kaikki-yoruba | The software that turns wiki markup into entries | None | Pinned; changes only when we change it | Its authors, who also run kaikki.org | A new version can move ids and relation lists | A trial run's list of changes | [L16](lessons.md#l16)–[L18](lessons.md#l18) |
| **Wiktionary API** (read, in kaikki-yoruba) | in | The log of deleted pages | None | Same weekly run | Wiktionary community | Without it a deleted word stays until the next monthly dump | A warning on the run | — |
| **kaikki-yoruba releases** | in | `entries.json`, `metadata.json` from `/releases/latest/download/` (the release also carries `dialect-synonyms.json`, unused here) | None (redirect, not API) | Weekly, tag `build-<run number>` | Speak Nigeria | A dropped field or relation level builds to nothing unless a floor catches it | `assertSenseRelationsArePresent`, entry floor 5,000, size budgets; issue opened | [L21](lessons.md#l21)–[L24](lessons.md#l24) |
| **GitHub Actions** | both | `refresh.yml` (Mon 09:00 UTC), `changes.yml` (on sheet edits and merge) | `github.token` with `contents`/`issues`/`pull-requests: write` | Weekly + on PR | Speak Nigeria | Opening the PR needs "Allow GitHub Actions to create and approve pull requests". Without it the branch is pushed and the issue carries a compare link | The issue | [L27](lessons.md#l27) |
| **Cloudflare Pages** | out | Runs `npm run build` on every push to `main`; serves `public/` at yorubadict.com | Dashboard | Every push | Speak Nigeria | The build fetches the latest release, so **a failed fetch fails the deploy** and the site stays on the previous version. Node version from `.node-version` (22) | Failed deploy in the Cloudflare dashboard | [L23](lessons.md#l23), [L24](lessons.md#l24), [L30](lessons.md#l30), [L42](lessons.md#l42) |
| **Wiktionary API** (write) | out | `{{etymid}}`, `idN=` edits via Pywikibot | Bot password on a personal account; 3 grants | By hand | The account holder | AbuseFilter can withhold `autoconfirmed`; changing the account password disables bot passwords | `tools/wiktionary/account.py`; the run stops on the first refusal | [L31](lessons.md#l31)–[L37](lessons.md#l37) |
| **Anthropic (Claude)** | out | Proposes address words, one spelling group per question | Agents (no key), or `ANTHROPIC_API_KEY` for the Batches API holdout | By hand, rarely | Speak Nigeria | **Never in the build**, so it can't fail one | `propose.py -ingest` rejects bad answers and counts them | [L26](lessons.md#l26), [L28](lessons.md#l28) |
| **yoruba_student_dict_platform** | both | Shared fixture `build/fixtures/search_agreement.json`; the same kaikki-yoruba release | — | By hand, when ranking changes | Speak Nigeria | The two search engines drift apart | `npm run check:search` here; vitest there | [L22](lessons.md#l22), [L41](lessons.md#l41) |
| **Leipzig Corpora Collection** | in (committed) | `data/frequency/yoruba.json` (CC BY 4.0), plus an English list | — | Fixed snapshot | Leipzig | Doesn't change unless replaced. **The licence requires the credit on the Building Blocks page** | — | [L1](lessons.md#l1) |
| **Google Ads tag, PostHog** | out | Pageviews and conversion events, after first paint and consent | Public tag ids | Per visit | Speak Nigeria | Blockers stop PostHog; each tag fails independently | `ANALYTICS-TASKS.md` | [L45](lessons.md#l45) |
| **PageSpeed Insights API** | out | Measurement only (`npm run psi`) | `PSI_API_KEY` in `.env.local` | By hand | Google | Caches per URL, so repeated runs return the same result | `psi-runs.mjs` adds a unique query string | [L45](lessons.md#l45) |

---

<a id="kaikki"></a>
## Wikimedia's dumps, and wiktextract

Until December 2026 this step was kaikki.org's. See [ADR-14](decisions.md#adr-14).

- **wiktextract's choices are structural.** How a page is split into records ([L16](lessons.md#l16)), where relation lists land ([L17](lessons.md#l17)), and how ids are formed ([L25](lessons.md#l25)) are its decisions. It is pinned to one commit, so they change only when we move the pin.
- **How a bad edit is handled** is in [kaikki-yoruba's README](https://github.com/SpeakNigeriaOrg/kaikki-yoruba#reading-wiktionary).
- **Fields it carries that we drop** are listed in [data-model.md](data-model.md#dropped-on-the-way).

## kaikki-yoruba

Ours, and shared with `yoruba_student_dict_platform`. It owns extraction, parsing, normalization, morpheme extraction and resolution, and the dialect import ([L22](lessons.md#l22)). Its `entries.json` is a **contract**: every field is present even when empty, so a consumer never needs to check for a missing field.

- **Release, not repo.** Generated data is never in its git history. Each run publishes `build-<n>`. yorubadict reads `/releases/latest/download/entries.json` and takes the tag from the `/releases/latest` redirect ([L24](lessons.md#l24)).
- **One release, two consumers.** A change here affects the platform too. Its tests, run with this repo checked out next to it, read `../yorubadict/data/dictionary-Yoruba.jsonl` as a real-corpus fixture.
- **A feature isn't live until a release carries it.** The sense-level relations sat on an unmerged branch while this repo shipped code for them ([L21](lessons.md#l21)). When yorubadict starts depending on a new upstream field, add a floor for it.
- **It checks its own output.** The workflow runs its tests, then compares 16 counts of content with the last release and refuses to publish if one fell by more than 3%.
- **It opens its own issue** ("The weekly refresh stopped") when a run fails.

## Wiktionary, write side

`tools/wiktionary` is the only code that changes anything outside this repo. The rules are in [tools/wiktionary/README.md](../tools/wiktionary/README.md) and [L31](lessons.md#l31)–[L37](lessons.md#l37). In short:

| | |
|---|---|
| Account | A personal account with a **bot password**, which is not a bot account. Grants: Basic rights, Edit existing pages, Edit your watchlist |
| Pace | `put_throttle = 40` in `user-config.py.example` (the tool's README and the comment above that line still say 60); stop on the first `AbuseFilterDisallowedError` |
| Flags | `bot=False`, `minor=False` on every save |
| Summary | `/* Yoruba */ … (semi-automated: each … written by hand, then uploaded via script to save typing time)` |
| Audit | `tools/wiktionary/records/`, one JSON + `.diff` per completed save, committed |
| Check standing | `.venv/bin/python account.py` |

## GitHub

- `refresh.yml` requests the permissions it uses (`contents`, `issues`, `pull-requests: write`), so it doesn't depend on the repo's default.
- **Pull requests opened by Actions** need "Allow GitHub Actions to create and approve pull requests". At the time of writing it is off for SpeakNigeriaOrg, so the issue carries a compare link instead (`e7a2170`). (That the organization setting must be enabled before the repository one is from GitHub's settings page, not from this repo.)
- A PR opened by a person runs `changes.yml`'s check straight away. Events caused by `github.token` don't start workflows (GitHub behaviour, also noted in `refresh.yml`), so on a bot-opened PR the check would first run when someone edits the sheet.

## Cloudflare Pages

- **Build command `npm run build`, output `public/`.** About 7,100 sitemap pages and about 3,500 forwarding pages are written at deploy time; they are gitignored.
- **Every deploy depends on fetching the release from GitHub.** In return, the pages always match the data they were built from. To remove the dependency, commit the pages and set the build command to none (README, "Deployment").
- **Limits that shaped the design:** about 2,000 static redirects, so the 3,514 single-word spellings forward with a page and a canonical link instead, and `check.py` warns once retirements pass 1,500. No catch-all rewrite; unknown paths return 404 ([L30](lessons.md#l30)).
- **A dashboard setting overrides the repo.** Caching → Configuration → Browser Cache TTL must be **"Respect Existing Headers"**. At 4 hours it rewrote `max-age` on JS, CSS and fonts but not on HTML or JSON ([L42](lessons.md#l42); source: the comments in `public/_headers`). If served headers stop matching `public/_headers`, check this first.
- `_headers` rules are *appended*, not overridden, so the fonts rule removes the general header before setting its own (`1cf15e7`).

## Anthropic

Used only by `tools/slugs/propose.py`, by hand, to propose the English word in an address. Questions and answers are **files** (`work/questions/`, `work/answers/`), so every answer can be checked against its question. `-ingest` drops any id that wasn't asked about, any word that isn't URL-safe, and any duplicate within a group. One spelling group in thirty is held back (`-reserved`) as a fixed sample for comparing a second model's answers. The model **never runs in `npm run build`** ([L26](lessons.md#l26)).
