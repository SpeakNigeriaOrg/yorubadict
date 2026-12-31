import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doubtfulAddresses, duplicateEntries, recordScore, renderScorecard, scoreOf, unfoundNames,
} from '../build/lib/scorecard.mjs';

const word = (id, headword, value, gloss, extra = {}) => ({
  id, headword, pos: 'verb', canonicalForm: { value }, senses: [{ glosses: [gloss] }], ...extra,
});
const named = (name) => ({ etymologyTemplates: [{ name: 'etymid', args: { 1: 'yo', 2: name } }] });

test('a rebuild of one release replaces its record and still compares with the release before', () => {
  const start = [{ release: 'build-31', entries: 1 }, { release: 'build-35', entries: 2 }];
  const { records, previous } = recordScore(start, { release: 'build-35', entries: 3 });
  assert.deepEqual(records.map((r) => [r.release, r.entries]), [['build-31', 1], ['build-35', 3]]);
  assert.equal(previous.release, 'build-31');
  assert.equal(recordScore([], { release: 'build-1' }).previous, null);
  assert.equal(recordScore(start, { release: 'build-36' }).previous.release, 'build-35');
});

test('one name shared by two entries of an etymology counts once', () => {
  const entries = [
    word('a', 'di', 'di', 'to become', named('become')),
    word('b', 'di', 'di', 'until', { ...named('become'), etymologyMorphemes: [{ chosenBy: 'anchor' }, { chosenBy: 'meaning' }] }),
  ];
  const s = scoreOf({ entries, tasks: { totals: { references: 7 } }, dataFileKb: 931.8 });
  assert.deepEqual(s, { entries: 2, namedEtymologies: 1, linksSettledByName: 1, linksGuessed: 7, dataFileKb: 932 });
});

test('the same word entered twice is found, and a homograph is not', () => {
  const twice = [word('a', 'kanju', 'kánjú', 'to hurry'), word('b', 'kanju', 'kánjú', 'to hurry')];
  assert.deepEqual(duplicateEntries(twice).map((g) => g.map((e) => e.id)), [['a', 'b']]);
  assert.equal(duplicateEntries([word('a', 'kan', 'kán', 'to drip'), word('b', 'kan', 'kán', 'to break')]).length, 0);
  assert.equal(duplicateEntries([word('a', 'kan', 'kán', 'x'), word('b', 'kan', 'kàn', 'x')]).length, 0);
});

test('a name under other tone marks is told apart from one the page lacks', () => {
  const entries = [word('a', 'di', 'di', 'to become', named('become')), word('b', 'mọ', 'mọ̀', 'to know', named('know'))];
  const { missing, otherTone } = unfoundNames(entries, [
    { page: 'Diran', form: 'dì', anchor: 'become' },
    { page: 'ilumoye', form: 'mọ', anchor: 'know' },
    { page: 'atawe', form: 'a', anchor: 'agent prefix' },
  ]);
  assert.deepEqual(otherTone.map((d) => d.page), ['Diran', 'ilumoye']);
  assert.deepEqual(missing.map((d) => d.page), ['atawe']);
});

test('an address cut short, numbered or empty is flagged, and a whole phrase is not', () => {
  const cases = [
    ['/yo/ru-poo/carry-a-chamber', 'to carry a chamber pot'],
    ['/yo/kanju/hurry-2', 'to hurry, to be in haste'],
    ['/yo/x/word', ''],
    ['/yo/joye/take-a-title', 'to take a title, to become a chief'],
    ['/yo/jale/steal', 'to steal'],
  ];
  const byId = new Map(cases.map(([a, g]) => [a, word(a, 'w', 'w', g)]));
  const flagged = doubtfulAddresses(cases.map(([a]) => ({ id: a, address: a, source: 'rule' })), byId);
  assert.deepEqual(flagged.map((f) => f.address), ['/yo/ru-poo/carry-a-chamber', '/yo/kanju/hurry-2', '/yo/x/word']);
});

test('the summary shows the change since the last release, and says so when nothing is wrong', () => {
  const score = { entries: 10, namedEtymologies: 4, linksSettledByName: 3, linksGuessed: 5, dataFileKb: 9 };
  const none = { duplicates: [], names: { missing: [], otherTone: [] }, addresses: [] };
  const text = renderScorecard({ score, previous: { ...score, release: 'build-1', entries: 8, linksGuessed: 9 }, ...none }).join('\n');
  assert.match(text, /\| Entries \| 8 \| 10 \| \+2 \|/);
  assert.match(text, /still guessed \| 9 \| 5 \| -4 \|/);
  assert.match(text, /Nothing found\./);
  assert.match(renderScorecard({ score, previous: null, ...none }).join('\n'), /\| Entries \| 10 \|/);
});
