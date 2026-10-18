# Runbook

What to do when something needs a person. Each entry starts from the symptom. For how things are supposed to work, see [weekly-refresh.md](weekly-refresh.md). For the reasons, see the lessons cited.

- [The "Dictionary changes" pull request is open](#sheet)
- [The "Dictionary refresh needs you" issue opened](#issue)
- [No refresh commit for weeks](#quiet)
- [A Cloudflare deploy failed](#deploy)
- [An address that used to work is broken](#address)
- [Served cache headers don't match `_headers`](#headers)
- [Wiktionary tool: login fails or saves are refused](#wiktionary)
- [Changing the ranking](#ranking)
- [Depending on a new upstream field](#upstream-field)
- [Building locally](#local)

---

<a id="sheet"></a>
## The "Dictionary changes" pull request is open

This is the normal weekly case, not a fault. Everything on the sheet is already served in a safe form.

1. In the PR, open **Files changed**, then use the ⋯ menu on `changes.md` → **Edit file**.
2. Change only the line under each item:
    - NEW WORD: `word:` (or `same as:` an address listed under WORD LEFT)
    - WORD LEFT: `gone: yes`
    - SPELLING CHANGED: `move: yes`
    - WORD MAY NOT FIT: `word:`
    - MATCHED: `same word: no`, only if the match is wrong
3. Commit. A check comments with what merging will do (✓) or what to fix (✗).
4. Merge. `changes.yml` writes the ledger and deletes the sheet.

A line left empty waits until next week; nothing is lost. The full guide is [tools/slugs/README.md](../tools/slugs/README.md). If the PR didn't open, the issue has a link that opens it.

<a id="issue"></a>
## The "Dictionary refresh needs you" issue opened

The issue body is `build/refresh-summary.md`. When the build itself passed and a later check failed, it adds a note saying so; the linked run shows which step failed. Open the run and find the first failed step.

| Failed step / message | Meaning | Do |
|---|---|---|
| "Rebuild…" with `Failed to fetch … releases/latest/download` | A GitHub error (a 5xx gets up to 3 attempts first; other errors fail at once) | Re-run the workflow |
| "Rebuild…" with "carries no sense-level relation lists" | The upstream release lost a field ([L21](lessons.md#l21)) | Look at kaikki-yoruba's latest release and recent commits, not this repo |
| "Rebuild…" with "over its … KB budget" | `entries.json` or `search-index.json` grew past the compressed budget | Remove what was added, or raise `MAX_BROTLI_KB` in `build/normalize.mjs` **with a note on what the extra size is for** |
| "Rebuild…" with "named by hand in public/page-render.js are not in this dictionary" | A word a hand-written page links to has gone or changed id | Fix the id in `public/page-render.js` |
| "Rebuild…" with "lost their entry this week and could not be matched" | **Flood**: more than `max(25, 2%)` addresses unsettled. Most likely the id scheme changed upstream ([L25](lessons.md#l25)) | Compare a few vanished ids with the new release's ids. Update `build/lib/continuity.mjs` for the new format, replay it against releases, then re-run. Don't edit hundreds of ledger records by hand |
| "Rebuild…" with "Two entries claim …" | Two ledger records give one address | `python3 tools/slugs/check.py` and fix the ledger |
| "Run the unit tests" | Resolution logic regressed against the new data, or a test is out of date | Reproduce locally (`npm run build && npm test`) |
| "Check the ranking…" | A ranking assertion no longer holds with this week's data | `npm run check:search`; decide whether the fixture or the data is wrong ([L41](lessons.md#l41)) |
| "Check the address ledger" | `check.py` found an error (warnings don't fail it) | Run it locally; its messages say what to fix |
| "Sanity-check the rebuilt entry count" | Fewer than 5,000 entries | kaikki-yoruba already checks its own output, so this probably points at this repo's build. The commit is already refused |

The issue closes itself on the next run that needs nothing.

<a id="quiet"></a>
## No refresh commit for weeks

"No changes since last refresh" every week can be true, or it can mean upstream has stopped. Nothing on this side tells the two apart.

1. Check kaikki-yoruba's **Releases**. Is the newest `build-N` recent?
2. If not, check kaikki-yoruba's **Actions**. A failed fetch or sanity-check step usually means kaikki.org moved the JSONL file (the URL is marked deprecated). Find the replacement on [kaikki.org's Yoruba index](https://kaikki.org/dictionary/Yoruba/index.html) or [its raw data page](https://kaikki.org/dictionary/rawdata.html) and update kaikki-yoruba's workflow.
3. If releases are recent but this repo has no commits, check this repo's Actions for skipped or disabled scheduled runs. GitHub disables schedules in repos with no activity for 60 days.

<a id="deploy"></a>
## A Cloudflare deploy failed

The site keeps serving the previous deploy.

| Log says | Do |
|---|---|
| `Failed to fetch … releases/latest/download` | Retry the deploy ([L24](lessons.md#l24)) |
| Node syntax or version errors | Check that `.node-version` (22) is still used |
| Any build assertion | As in the issue table above. Cloudflare runs the same `npm run build` |

<a id="address"></a>
## An address that used to work is broken

1. Find the entry. Search the ledger for the word: `grep -n '"word": "take"' data/url-slugs.json`.
2. If the record's `spelling`/`word` differ from the old address, the old pair should be in `retired`. If it isn't, the ledger may not have been `published` when it changed ([L29](lessons.md#l29)). Add the pair to `retired`.
3. If the record has `gone: true`, the address redirects (302) to its spelling page, as intended.
4. If there's no record for the id, check `data/address-history.json` and this week's sheet. It may be a rename waiting for `same as:`.
5. Check the deployed `/_redirects` for the line. Cloudflare honours about 2,000 rules, and `check.py` warns once retirements pass 1,500 ([L30](lessons.md#l30)).

<a id="headers"></a>
## Served cache headers don't match `_headers`

Check the Cloudflare dashboard → yorubadict.com → Caching → Configuration → **Browser Cache TTL**. It must be **Respect Existing Headers** ([L42](lessons.md#l42)). Note that `_headers` rules are appended, not overridden (`1cf15e7`).

<a id="wiktionary"></a>
## Wiktionary tool: login fails or saves are refused

| Symptom | Do |
|---|---|
| Login fails after previously working | Someone may have changed the account's main password, which disables every bot password. Reset it at Special:BotPasswords ([L37](lessons.md#l37)) |
| "Main-account login via action=login is deprecated" | You're not using the bot password. See `tools/wiktionary/README.md` |
| `AbuseFilterDisallowedError`, run stopped | The tool stops on a refusal by design ([L33](lessons.md#l33)). Run `.venv/bin/python account.py`. If `autoconfirmed` is missing, wait: it is restored automatically, and there is nothing to apply for. Editing by hand in the meantime is fine |
| "No Yoruba section on …" | A very large page split into subpages. The tools resolve subpages through `lib/pages.py`; check that both scripts use it ([L34](lessons.md#l34)) |
| "Could not read a single heading out of this worksheet." | Run `-propose -regenerate`. An unreadable worksheet is rebuilt from scratch, so re-enter its `id:` lines |
| A page was saved with only some of its pointers | Fixed in `584f488`. Re-run the same parent; existing pointers are left as they are |

<a id="ranking"></a>
## Changing the ranking

1. `node build/check-search-drift.mjs --save`, which saves a local, temporary baseline.
2. Make the change in `public/english-relevance.js` or `build/lib/search-index.mjs`. A change to `search-index.mjs` needs `npm run build` before the next step, because the drift check reads the built index.
3. `npm run check:drift`: what moved across the 400 most common definition clauses. Look especially for former top-five results that fell out of the top ten.
4. `npm run check:search`: the fixture shared with the platform. If the change is intended, update `build/fixtures/search_agreement.json` **in both repos** ([L41](lessons.md#l41)).
5. If you add documents to the index, freeze the statistics first ([L39](lessons.md#l39)).

<a id="upstream-field"></a>
## Depending on a new upstream field

1. Add it in kaikki-yoruba (`src/lib/normalizer.mjs`), with a test, and merge. **A field on an unmerged branch never reaches a release** ([L21](lessons.md#l21)).
2. Wait for or trigger kaikki-yoruba's workflow, then confirm the release's `entries.json` has it.
3. Use it here, and add a floor in `build/normalize.mjs` that fails if it arrives empty.
4. Update the crosswalk in [data-model.md](data-model.md#crosswalk).

<a id="local"></a>
## Building locally

```
npm run build    # latest release; needs network
npm run serve    # http://localhost:8080
npm test
```

The offline sample build (`npm run build -- data/sample.entries.json`) doesn't work at present ([revisions.md](revisions.md) #29).

Don't commit `public/data/*` from a local build. The refresh owns it, and a local build has no release tag ([L23](lessons.md#l23)). On Windows, tests need file URLs for ESM imports, which they already use (`b0840c3`).
