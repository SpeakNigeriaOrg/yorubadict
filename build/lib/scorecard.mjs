// build/lib/scorecard.mjs
//
// Two things a large round of Wiktionary editing needs and nothing else said:
// how much of it arrived, and what in it looks like a slip.
//
// The scorecard is one record per release in data/scorecard.json, so each
// refresh can be read against the one before. The list of likely slips is
// worked out fresh each time. Both are reported in the refresh summary, and
// neither ever stops a build: they are for a person to read, not a gate.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { etymologyNames } from './etymology-name.mjs';
import { wordFromDefinition } from './address.mjs';

/** What is counted, in the order it is shown. */
export const SCORE_ROWS = [
  ['entries', 'Entries'],
  ['namedEtymologies', 'Named etymologies'],
  ['linksSettledByName', 'Compound parts settled by a name'],
  ['linksGuessed', 'Compound parts still guessed'],
  ['dataFileKb', 'Main data file, KB compressed'],
];

export function scoreOf({ entries, tasks, dataFileKb }) {
  const names = new Set();
  let settled = 0;
  for (const entry of entries) {
    for (const name of etymologyNames(entry)) names.add(`${entry.headword}\u0000${name}`);
    for (const m of entry.etymologyMorphemes || []) {
      if (m.chosenBy === 'anchor') settled++;
    }
  }
  return {
    entries: entries.length,
    namedEtymologies: names.size,
    linksSettledByName: settled,
    linksGuessed: tasks.totals.references,
    dataFileKb: Math.round(dataFileKb),
  };
}

/**
 * Put this release's record in the list. Rebuilding a release replaces its own
 * record rather than adding one, so "last time" is always an earlier release
 * and not this morning's run of the same one.
 */
export function recordScore(records, record) {
  const at = records.findIndex((r) => r.release === record.release);
  const earlier = at === -1 ? records : records.slice(0, at);
  return { records: [...earlier, record], previous: earlier[earlier.length - 1] ?? null };
}

export const loadScores = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
export const saveScores = (file, records) =>
  // One release a line, so a week's change is a one-line diff.
  writeFileSync(file, `[\n${records.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);

// Wiktionary's page for a Yoruba word is its spelling without tone marks. The
// dots of ẹ, ọ and ṣ are letters and stay.
const pageOf = (form) =>
  String(form || '').normalize('NFD').replace(/[\u0300\u0301\u0304]/g, '').normalize('NFC');

/** Same page, same word, same part of speech, same definitions: one word entered twice. */
export function duplicateEntries(entries) {
  const groups = new Map();
  for (const e of entries) {
    const senses = (e.senses || []).map((s) => s.glosses || []);
    if (!senses.some((g) => g.length)) continue;
    const key = JSON.stringify([e.headword, e.canonicalForm?.value, e.pos, senses]);
    groups.set(key, [...(groups.get(key) || []), e]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/**
 * Compounds pointing at an etymology name that was not found, in two kinds. A
 * name missing from the page is a slip on Wiktionary. A name that is there, on
 * a word with different tone marks, works for Wiktionary's readers and is
 * missed only here, because the lookup compares the marks.
 */
export function unfoundNames(entries, danglingAnchors) {
  const onPage = new Set();
  for (const e of entries) for (const n of etymologyNames(e)) onPage.add(`${e.headword}\u0000${n}`);
  const missing = [];
  const otherTone = [];
  for (const d of danglingAnchors) {
    (onPage.has(`${pageOf(d.form)}\u0000${d.anchor}`) ? otherTone : missing).push(d);
  }
  return { missing, otherTone };
}

/**
 * New words whose rule-made address wants a second look, and why: nothing
 * usable in the definition, a number because the plain word was taken, or a
 * phrase the rule cut off at three words ("carry a chamber pot").
 */
export function doubtfulAddresses(newcomers, byId) {
  const out = [];
  for (const n of newcomers) {
    if (n.source !== 'rule') continue;
    const word = n.address.split('/').pop();
    const definition = (byId.get(n.id)?.senses || []).map((s) => (s.glosses || [])[0]).find(Boolean) || '';
    const bare = word.replace(/-\d+$/, '');
    if (!wordFromDefinition(definition)) out.push({ address: n.address, why: 'no word could be taken from the definition' });
    else if (bare !== word) out.push({ address: n.address, why: `“${bare}” was already taken here` });
    else if (bare.split('-').length === 3 && continuesPast(bare, definition)) {
      out.push({ address: n.address, why: `cut short: “${definition.split(/[;,]/)[0]}”` });
    }
  }
  return out;
}

function continuesPast(word, definition) {
  const clause = definition
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(/[;,]/)[0]
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .split(/\s+/)
    .join('-');
  return `-${clause}-`.includes(`-${word}-`) && !`-${clause}`.endsWith(`-${word}`);
}

const shown = (list, render, max = 20) => [
  ...list.slice(0, max).map((x) => `  - ${render(x)}`),
  ...(list.length > max ? [`  - …and ${list.length - max} more`] : []),
];

/** The scorecard and the list, as Markdown lines for the refresh summary. */
export function renderScorecard({ score, previous, duplicates, names, addresses, sizeWarning }) {
  const lines = ['', '### Scorecard', ''];
  if (previous) {
    lines.push(`| | ${previous.release} | Now | Change |`, '|---|---:|---:|---:|');
    for (const [key, label] of SCORE_ROWS) {
      const change = score[key] - previous[key];
      lines.push(`| ${label} | ${previous[key]} | ${score[key]} | ${change > 0 ? '+' : ''}${change} |`);
    }
  } else {
    lines.push('| | Now |', '|---|---:|', ...SCORE_ROWS.map(([key, label]) => `| ${label} | ${score[key]} |`));
  }
  if (sizeWarning) lines.push('', `**${sizeWarning}**`);

  const found = [];
  if (duplicates.length) {
    found.push(`- **Entered twice** (${duplicates.length})`);
    found.push(...shown(duplicates, (g) => g.map((e) => e.path || e.id).join(' and ')));
  }
  if (names.missing.length) {
    found.push(`- **Points at an etymology name the page does not have** (${names.missing.length})`);
    found.push(...shown(names.missing, (d) => `${d.page}: “${d.anchor}” on ${d.form}`));
  }
  if (addresses.length) {
    found.push(`- **New address to look at** (${addresses.length})`);
    found.push(...shown(addresses, (a) => `${a.address} - ${a.why}`));
  }
  if (names.otherTone.length) {
    found.push(
      `- **Name is on the page, under other tone marks** (${names.otherTone.length}). ` +
        'Fine on Wiktionary; the dictionary does not follow these yet.'
    );
  }
  lines.push('', '### Worth a look', '', ...(found.length ? found : ['Nothing found.']));
  return lines;
}
