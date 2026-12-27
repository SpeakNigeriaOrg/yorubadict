// {{ety}} and {{etymon}} name an etymology through id=, just as {{etymid}} does.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { etymologyName, etymologyNames } from '../build/lib/etymology-name.mjs';
import { synthesizeRelationships } from '../build/lib/relationships.mjs';
import { allForms } from '../build/lib/orthography.mjs';

const named = (...templates) => ({ etymologyTemplates: templates });

test('a name is read from etymid, ety and etymon alike', () => {
  assert.equal(etymologyName(named({ name: 'etymid', args: { 1: 'yo', 2: 'thirty' } })), 'thirty');
  assert.equal(etymologyName(named({ name: 'ety', args: { 1: 'yo', id: 'thirty', 2: ':inh' } })), 'thirty');
  assert.equal(etymologyName(named({ name: 'etymon', args: { 1: 'yo', id: 'house' } })), 'house');
});

test('the parts of an ety template are not mistaken for a name', () => {
  assert.equal(etymologyName(named({ name: 'ety', args: { 1: 'yo', 2: ':bor', 3: 'en:cookie<id:biscuit>' } })), null);
  assert.equal(etymologyName(named({ name: 'af', args: { 1: 'yo', 2: 'ọ-', id1: 'nominalizing prefix' } })), null);
  assert.equal(etymologyName(named({ name: 'ety', args: { 1: 'en', id: 'thirty' } })), null);
  assert.equal(etymologyName({}), null);
});

test('etymid wins when a section has both, and a repeated name counts once', () => {
  const both = named({ name: 'ety', args: { 1: 'yo', id: 'b' } }, { name: 'etymid', args: { 1: 'yo', 2: 'a' } });
  assert.deepEqual(etymologyNames(both), ['a', 'b']);
  const same = named({ name: 'ety', args: { 1: 'yo', id: 'a' } }, { name: 'etymid', args: { 1: 'yo', 2: 'a' } });
  assert.deepEqual(etymologyNames(same), ['a']);
});

test('a compound pointing at an ety name reaches that etymology, not its twin', () => {
  const entry = (id, spelling, number, meaning, templates = [], morphemes = []) => ({
    id, headword: spelling, pos: 'noun', langCode: 'yo',
    canonicalForm: { value: spelling, inferenceMethod: 'explicit_canonical_tag', confidence: 1, originalValue: spelling },
    altForms: [], ipa: [], forms: allForms(spelling), etymologyNumber: number, etymologyText: null,
    etymologyTemplates: templates, etymologyMorphemes: morphemes, usedInCompounds: [], dialectSynonyms: [],
    senses: [{ id: `${id}-s0`, glosses: [meaning], rawGlosses: [], tags: [] }],
    synonyms: [], antonyms: [], derivedTerms: [], relatedTerms: [], coordinateTerms: [], hyponyms: [], hypernyms: [],
    descendants: [],
  });
  const { entries } = synthesizeRelationships([
    entry('en-irú-1', 'irú', '1', 'type', [{ name: 'etymid', args: { 1: 'yo', 2: 'type' } }]),
    entry('en-irú-2', 'irú', '2', 'seed', [{ name: 'ety', args: { 1: 'yo', id: 'seed' } }]),
    entry('en-irúgbìn', 'irúgbìn', null, 'seed for sowing',
      [{ name: 'com', args: { 1: 'yo', 2: 'irú', 3: 'ìgbìn', id1: 'seed' } }],
      [{ form: 'irú', gloss: null, resolved: true, entryIds: ['en-irú-1', 'en-irú-2'], bound: false, analysis: 0, analysisTemplate: 'com' }]),
  ]);
  const part = entries.find((e) => e.id === 'en-irúgbìn').etymologyMorphemes[0];
  assert.equal(part.chosenBy, 'anchor');
  assert.equal(part.chosenEntryId, 'en-irú-2');
});
