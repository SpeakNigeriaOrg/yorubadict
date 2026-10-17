# Integrations

One row per external system: what we take from it or send to it, under what
contract, and what happens when it changes or fails. The rows are ordered by how
much of the dictionary depends on them. The prose under the table covers what
doesn't fit in a cell.

Lessons are cited as L-numbers; see [lessons.md](lessons.md). For data shapes, see
[data-model.md](data-model.md). For where each one sits, see
[context-and-data-flow.md](context-and-data-flow.md).

| System | Direction | What | Auth | Cadence | Owner | If it changes or fails | How we find out | Lessons |
|---|---|---|---|---|---|---|---|---|
| **en.wiktionary.org** (read, via Kaikki) | in | All dictionary content | — | Continuous | Wiktionary community | Content changes every week; structure changes (page splits, renamed templates) move ids and fields | Weekly sheet; quality report; [L21](lessons.md#l21) floors | [L2](lessons.md#l2), [L16](lessons.md#l16)–[L19](lessons.md#l19), [L25](lessons.md#l25) |
| **kaikki.org** | in, to kaikki-yoruba | `kaikki.org-dictionary-Yoruba.jsonl` | None | kaikki.org's schedule; fetched Mon 06:00 UTC | kaikki.org (wiktextract) | **URL marked deprecated by kaikki.org**; schema drift in wiktextract | kaikki-yoruba's sanity-check step fails, so no new release, so our refresh finds nothing new | [L18](lessons.md#l18)–[L20](lessons.md#l20) |
| **Wiktionary API** (read, in kaikki-yoruba) | in | `Module:dialect synonyms/yo/*` (about 140 Lua pages) | None | Same weekly run | Wiktionary community | Non-fatal: falls back to the committed snapshot. **With no snapshot, relation lists go unfiltered and table text returns** | A warning in kaikki-yoruba's run log only | [L18](lessons.md#l18) |
| **kaikki-yoruba releases** | in | `entries.json`, `metadata.json` from `/releases/latest/download/` | None (redirect, not API) | Weekly, tag `build-<run number>` | Speak Nigeria | A dropped field or relation level builds silently to nothing unless a floor catches it | `assertSenseRelationsArePresent`, entry floor 5,000, size budgets; issue opened | [L21](lessons.md#l21)–[L24](lessons.md#l24) |
| **GitHub Actions** | both | `refresh.yml` (Mon 09:00 UTC), `changes.yml` (on sheet edits and merge) | `github.token` with `contents`/`issues`/`pull-requests: write` | Weekly + on PR | Speak Nigeria | Opening the PR needs "Allow GitHub Actions to create and approve pull requests" (org, then repo). Without it the branch is pushed and the issue carries a one-click link | The issue | [L27](lessons.md#l27) |
| **Cloudflare Pages** | out | Runs `npm run build` on every push to `main`; serves `public/` at yorubadict.com | Dashboard | Every push | Speak Nigeria | Build fetches the latest release, so **a failed fetch fails the deploy** and the site stays on the previous commit. Node version from `.node-version` (22) | Red deploy in the Cloudflare dashboard | [L23](lessons.md#l23), [L24](lessons.md#l24), [L30](lessons.md#l30), [L42](lessons.md#l42) |
| **Wiktionary API** (write) | out | `{{etymid}}`, `idN=` edits via Pywikibot | Bot password on a personal account; 3 grants | By hand, one page per run | The account holder | AbuseFilter can withhold `autoconfirmed`; changing the account password disables bot passwords | `tools/wiktionary/account.py`; the run stops on the first refusal | [L31](lessons.md#l31)–[L37](lessons.md#l37) |
| **Anthropic (Claude)** | out | Proposes address words, one spelling group per question | Agents (no key), or `ANTHROPIC_API_KEY` for the Batches API holdout | By hand, rarely | Speak Nigeria | **Never in the build**, so it can't fail one | `propose.py -ingest` rejects bad answers and counts them | [L26](lessons.md#l26), [L28](lessons.md#l28) |
| **yoruba_student_dict_platform** | both | Shared fixture `build/fixtures/search_agreement.json`; the same kaikki-yoruba release | — | By hand, when ranking changes | Speak Nigeria | The two engines drift | `npm run check:search` here; vitest there | [L22](lessons.md#l22), [L41](lessons.md#l41) |
| **Leipzig Corpora Collection** | in (committed) | `data/frequency/yoruba.json` (CC BY 4.0), plus an English list | — | Fixed snapshot | Leipzig | Nothing changes unless replaced. **The licence requires the credit on the Building Blocks page** | — | [L1](lessons.md#l1) |
| **Google Ads tag, PostHog** | out | Pageviews and conversion events, after first paint and consent | Public tag ids | Per visit | Speak Nigeria | Blockers stop PostHog; each tag fails independently | `ANALYTICS-TASKS.md` | [L45](lessons.md#l45) |
| **PageSpeed Insights API** | out | Measurement only (`npm run psi`) | `PSI_API_KEY` in `.env.local` | By hand | Google | Caches per URL, so repeated runs look like agreement | `psi-runs.mjs` adds a unique query string | [L45](lessons.md#l45) |

---

<a id="kaikki"></a>
## kaikki.org

The first automated step in the chain, and the one we control least. Three
things to know:

- **The URL is on notice.** kaikki-yoruba fetches
  `https://kaikki.org/dictionary/Yoruba/kaikki.org-dictionary-Yoruba.jsonl`,
  which kaikki.org's own index marks "DEPRECATED - will be removed in the near
  future". When it goes, kaikki-yoruba's sanity check fails, no release is
  published, and yorubadict's Monday refresh rebuilds the same release and
  commits nothing. **Nothing on this side reports that.** A week of "no changes"
  looks the same as a dead upstream. Check kaikki.org's
  [index](https://kaikki.org/dictionary/Yoruba/index.html) and
  [raw data page](https://kaikki.org/dictionary/rawdata.html) for the
  replacement. kaikki-yoruba's workflow comments say the same.
- **wiktextract's choices are structural.** Where relation lists land
  ([L17](lessons.md#l17)), how a page is cut into records ([L16](lessons.md#l16)),
  and what the id hashes ([L25](lessons.md#l25)) are all wiktextract's decisions.
  A change there would show up as a flood of renamed ids, which is exactly the
  case the 2% flood limit stops the build for.
- **Fields it carries that we drop** are listed in
  [data-model.md](data-model.md#dropped-on-the-way). Two of them are worth a
  decision (`senseid`, `etymology_links`).

## kaikki-yoruba

Ours, and shared with `yoruba_student_dict_platform`. It owns parsing,
normalization, morpheme extraction and resolution, and the dialect import
([L22](lessons.md#l22)). Its `entries.json` is a **contract**: every field is
present even when empty, so a consumer never needs a guard.

- **Release, not repo.** Generated data is never in its git history. Each run
  publishes `build-<n>`. yorubadict reads
  `/releases/latest/download/entries.json` and takes the tag from the
  `/releases/latest` redirect ([L24](lessons.md#l24)).
- **Same release, two consumers.** A change here affects the platform too. Run
  its tests with this repo checked out next to it, and they read
  `../yorubadict/data/dictionary-Yoruba.jsonl` as a real-corpus fixture.
- **A feature isn't live until a release carries it.** The sense-level relations
  sat on an unmerged branch while this repo shipped code for them
  ([L21](lessons.md#l21)). When yorubadict starts depending on a new upstream
  field, add a floor for it.
- **Its README's "open items" are out of date.** It still says yorubadict is
  "not yet integrated as a consumer". It has been since July 2026.

## Wiktionary, write side

`tools/wiktionary` is the only code that changes anything outside this repo. The
rules are in [tools/wiktionary/README.md](../tools/wiktionary/README.md) and
[L31](lessons.md#l31)–[L37](lessons.md#l37). The short version:

| | |
|---|---|
| Account | A personal account with a **bot password**, which is not a bot account. Grants: Basic rights, Edit existing pages, Edit your watchlist |
| Pace | `put_throttle = 60`; quit on the first `AbuseFilterDisallowedError` |
| Flags | `bot=False`, `minor=False` on every save |
| Summary | `/* Yoruba */ … (semi-automated: each … written by hand, then uploaded via script to save typing time)` |
| Audit | `tools/wiktionary/records/`, one JSON + `.diff` per real save, committed |
| Check standing | `.venv/bin/python account.py` |

## GitHub

- `refresh.yml` asks for exactly the permissions it uses (`contents`, `issues`,
  `pull-requests: write`), so it doesn't depend on the repo's default.
- **Pull requests opened by Actions** need the org-level setting first. While
  it's off, the repo-level checkbox is greyed out. At the time of writing the
  SpeakNigeriaOrg setting is off, so the issue carries a compare link instead
  (`e7a2170`).
- A PR opened by a person runs `changes.yml`'s check straight away. Events
  caused by `github.token` don't start workflows, so on a bot-opened PR the
  check would first run when someone edits the sheet.

## Cloudflare Pages

- **Build command `npm run build`, output `public/`.** About 7,100 HTML pages
  (about 75 MB) are written at deploy time and are gitignored.
- **Every deploy depends on a GitHub fetch.** That is the trade for pages that
  can never be stale against their data. The fallback, if it ever stops being
  worth it, is to commit the pages and set the build command to none (README,
  "Deployment").
- **Limits that shaped the design:** about 2,000 static redirects, so the 3,514
  one-word spellings forward with a canonical link instead and `check.py` caps
  retirements at 1,500. No catch-all rewrite; unknown paths really 404
  ([L30](lessons.md#l30)).
- **A dashboard setting overrides the repo.** Caching → Configuration →
  Browser Cache TTL must be **"Respect Existing Headers"**. At 4 hours it
  silently rewrote `max-age` on JS, CSS and fonts but not on HTML or JSON
  ([L42](lessons.md#l42)). If served headers stop matching `public/_headers`,
  look there first.
- `_headers` rules are *appended*, not overridden, so the fonts rule detaches the
  general header before setting its own (`1cf15e7`).

## Anthropic

Used only by `tools/slugs/propose.py`, by hand, to propose the English word in an
address. Questions and answers are **files** (`work/questions/`,
`work/answers/`), so every answer can be checked against its question.
`-ingest` drops any id that wasn't asked about, any word that isn't URL-safe, and
any duplicate within a group. One spelling group in thirty is held back
(`-reserved`) as a fixed sample for comparing a second model's answers. The
model **never runs in `npm run build`** ([L26](lessons.md#l26)).
