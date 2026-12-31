// build/lib/relationships.mjs
//
// Stage 3: Relationship synthesis. Wiktionary/Kaikki relationships are
// spellings, not stable references, and are frequently asymmetric (a lists
// b as "derived" but b has no back-reference to a). This stage:
//
//   1. Builds an alias index: spelling -> [entry ids] (a spelling may be
//      shared by several homographs / etymologies, e.g. "de" x5).
//   2. Resolves every relation list's free-text "word" against that index.
//   3. Synthesizes reciprocal links so relationships are navigable in both
//      directions, tagging them with provenance so the UI (and anyone
//      auditing the data) can tell "the dictionary said this" apart from
//      "we inferred this."

import { spellingsForEntry, toneInsensitiveForm, orthographyInsensitiveForm } from './orthography.mjs';
import { etymologyNames } from './etymology-name.mjs';

// Three indexes over the same spellings, so a cross-reference written with the
// wrong diacritics can still find the word it means.
//
// Resolution used to be exact-match only, and the validation report has always
// reported the near-misses separately - "cross-reference with the wrong tone
// marks" (149 items) and "with a missing or extra underdot" (40) - without ever
// using what it knew. Those references point at words that ARE in the
// dictionary; they were rendered as dead ends purely because a tone mark was
// wrong. Sense-level relations bring 208 more of them.
//
// The tiers stay separate rather than collapsing into one normalized index,
// because that would be a different claim: entries differing only in tone are
// different words in Yoruba, so an exact hit must always win and a tone hit
// must be recorded as the inference it is.
function buildAliasIndex(entries) {
  const exact = new Map(); // spelling -> Set(entryId)
  const tone = new Map(); // tone-insensitive spelling -> Set(entryId)
  const ortho = new Map(); // underdot- and tone-insensitive -> Set(entryId)

  const add = (map, spelling, id) => {
    if (!spelling) return;
    if (!map.has(spelling)) map.set(spelling, new Set());
    map.get(spelling).add(id);
  };

  for (const entry of entries) {
    for (const spelling of spellingsForEntry(entry)) {
      add(exact, spelling, entry.id);
      add(tone, toneInsensitiveForm(spelling), entry.id);
      add(ortho, orthographyInsensitiveForm(spelling), entry.id);
    }
  }

  // `get` keeps the old call shape, so everything reading the alias index as a
  // plain spelling -> ids map (the dialect pass, search-index callers) is
  // unaffected by the two new tiers.
  return {
    get: (text) => exact.get(text),
    exact,
    tone,
    ortho,
  };
}

const startsUpper = (text) => /^\p{Lu}/u.test(text || '');

// Both fallback tiers lowercase, which lets a common noun collide with a proper
// name. Yoruba forms given names from common nouns systematically - Akin from
// akin, Olú from olú, Ẹ̀bùn from ẹ̀bùn - so that collision is not an edge case,
// it is the shape of the vocabulary. Capitalization has to count as part of the
// spelling here, exactly as an underdot does.
//
// Measured over the corpus, allowing a case difference produced 86 matches and
// every direction was wrong:
//
//   lowercase reference -> Capitalized entry    24 matches
//     ẹ̀gún (thorn) -> Ègùn (the Ogu people), sá -> Sà ("Sir"),
//     èrò (thought) -> Èró (a town), èbíbì -> Ẹ̀bìbì (a festival)
//
//   Capitalized reference -> lowercase entry    62 matches
//     31 made a word derive from itself, because the name IS the derived term:
//     akin -> "Akin" -> akin, èlú -> "Elú" -> èlú, òsì -> "Òsì" -> òsì. That
//     alone took circular derivations from 1 to 17. Of the other 31,
//     Ilẹ̀ (ground) -> alẹ̀ (night) and Éfà -> ẹ̀fà are plainly different words.
//
// A handful of genuine sentence-case references (Sìbí -> sìbí) are lost with
// them. Those stay in the validation report as the easy Wiktionary fixes they
// are, which is better than guessing at 86 links to get a dozen right.
//
// The guard applies to the fallbacks only. An exact match is what the source
// wrote, and nothing here second-guesses that.
function candidatesFor(ids, text, byId) {
  if (!byId) return ids;
  const wanted = startsUpper(text);
  const kept = ids.filter((id) => startsUpper(byId.get(id)?.canonicalForm?.value) === wanted);
  return kept.length ? kept : null;
}

/** The best match for a free-text cross-reference, and how it was found. */
function lookupAlias(aliasIndex, text, byId) {
  const hit = aliasIndex.exact.get(text);
  if (hit && hit.size) return { ids: [...hit], matchedBy: 'exact' };

  const toneHit = aliasIndex.tone.get(toneInsensitiveForm(text));
  if (toneHit && toneHit.size) {
    const ids = candidatesFor([...toneHit], text, byId);
    if (ids) return { ids, matchedBy: 'tone' };
  }

  const orthoHit = aliasIndex.ortho.get(orthographyInsensitiveForm(text));
  if (orthoHit && orthoHit.size) {
    const ids = candidatesFor([...orthoHit], text, byId);
    if (ids) return { ids, matchedBy: 'underdot' };
  }

  return null;
}

function resolveList(list, aliasIndex, unresolvedLog, relationType, sourceId, byId, meaning = null) {
  return (list || []).map((item) => {
    // Older releases (before kaikki-yoruba imported the dialect tables from
    // source) put a synthetic escape-hatch item in place of a flattened table.
    // Tolerated so an older artifact still builds; nothing emits it now.
    if (item.type === 'external_link') {
      return { ...item, resolved: true, entryIds: [] };
    }

    // A descendant is by definition a word in another language - every one of
    // the 317 in the corpus carries a non-Yoruba langCode. Matching them
    // against a Yoruba-only alias index can only ever produce a false
    // positive: English "dodo" and Nigerian Pidgin "dodo" were each resolving
    // to all 8 Yoruba "dòdò" homographs, rendering 16 Yoruba pills where the
    // data says "English: dodo". The rest failed to match and were logged as
    // missing Yoruba entries, which they were never going to be - 255 of the
    // report's "unknown referenced words" were this.
    if (item.langCode && item.langCode !== 'yo') {
      return { ...item, entryIds: [], resolved: false, foreign: true };
    }

    const hit = lookupAlias(aliasIndex, item.text, byId);
    if (hit) {
      const resolved = { ...item, entryIds: hit.ids, resolved: true };
      // Only recorded when it is not the plain exact match, so the common case
      // stays the same shape it has always been and the artifact does not grow
      // a key on every item to say "nothing to see here".
      if (hit.matchedBy !== 'exact') resolved.matchedBy = hit.matchedBy;

      // A spelling shared by several homographs says nothing about which one is
      // meant - unless the meaning it was listed under discriminates between
      // them. Reuses the same scorer the etymology pass uses; the winner is
      // moved to the front, because relationPillsHtml links entryIds[0] and
      // flags the rest as a guess.
      if (hit.ids.length > 1 && meaning) {
        const winner = pickByDiscriminatingMeaning(meaning, hit.ids, byId);
        if (winner) {
          resolved.entryIds = [winner, ...hit.ids.filter((id) => id !== winner)];
          resolved.resolution = { method: 'glossOverlap', candidateCount: hit.ids.length };
        } else {
          resolved.resolution = { method: 'ambiguous', candidateCount: hit.ids.length };
        }
      }
      return resolved;
    }

    unresolvedLog.push({ sourceEntryId: sourceId, relationType, text: item.text });
    return { ...item, entryIds: [], resolved: false };
  });
}

// Entries sharing an exact, tone-marked spelling are the same written word
// with different senses; entries differing only in tone are different words
// entirely. So this groups on forms.exact and never on a normalized form -
// putting "gbà" and "gbá" in one group would teach the opposite of how Yoruba
// works. 1,161 entries (18.5%) have at least one sibling.
function attachSiblings(entries) {
  const byExact = new Map();
  for (const entry of entries) {
    const key = entry.forms.exact;
    if (!byExact.has(key)) byExact.set(key, []);
    byExact.get(key).push(entry);
  }

  for (const group of byExact.values()) {
    if (group.length < 2) continue;
    // Stable, meaningful order: etymology number when Wiktionary gave one,
    // then part of speech, so the list reads the same way the source page does.
    const ordered = [...group].sort((a, b) => {
      const na = Number(a.etymologyNumber) || Infinity;
      const nb = Number(b.etymologyNumber) || Infinity;
      if (na !== nb) return na - nb;
      return (a.pos || '').localeCompare(b.pos || '');
    });
    for (const entry of ordered) {
      entry.siblingEntryIds = ordered.filter((e) => e.id !== entry.id).map((e) => e.id);
    }
  }
}

// Wiktionary's own answer to "which meaning of this word?", and the only
// non-inferential signal we have.
//
// {{etymid|yo|kill}} at the top of an etymology section names it; a compound
// then points at that name with id1=kill on {{compound}}/{{af}}. Someone who
// knows the word wrote both halves down, so an anchor beats every heuristic
// here - gloss overlap, frequency, and the fall-through to whichever entry
// came first, each of which has been caught getting this wrong.
//
// Keyed on every spelling the entry answers to, not just the page title. The
// anchor lives on a page called "odo" but the compound pointing at it writes
// the toned form, odò - keying on the title alone matched neither.
// spellingsForEntry is the same set the alias index uses, for the same reason.
// Maps to a SET, because one anchor can legitimately name several entries:
// Kaikki splits a single etymology section into one record per part of speech,
// and they all carry that section's {{etymid}}. de's "arrive" section is both
// a verb ("to arrive") and a preposition ("up to, as far as"). An anchor that
// narrows six candidates to two has still done nearly all the work, so the
// meaning tiebreak runs inside that pair rather than over the whole six.
function buildAnchorTable(entries) {
  const table = new Map(); // "spelling anchor" -> Set(entryId)
  const add = (entry, anchor) => {
    if (typeof anchor !== 'string' || !anchor) return;
    for (const spelling of spellingsForEntry(entry)) {
      for (const key of [`${spelling} ${anchor}`, `${spelling.toLowerCase()} ${anchor}`]) {
        if (!table.has(key)) table.set(key, new Set());
        table.get(key).add(entry.id);
      }
    }
  };
  for (const entry of entries) {
    for (const name of etymologyNames(entry)) add(entry, name);
    for (const sense of entry.senses || []) {
      add(entry, Array.isArray(sense.senseid) ? sense.senseid[0] : sense.senseid);
    }
  }
  return table;
}

// The same names, keyed by the page they are written on. Wiktionary drops tone
// marks when it forms a link, so {{com|yo|dì|id1=become}} opens the page "di"
// and lands on the section named "become", whatever tone that word carries.
// The table above cannot follow it there: the word is di, the compound writes
// dì, and the tone marks disagree. The name decides the link, because an editor
// chose it. The disagreement is still logged: it can be how the part sounds
// inside the compound, or a wrong mark in the etymology, and only a person who
// knows the word can say which.
function buildPageAnchorTable(entries) {
  const table = new Map(); // page title -> Map(anchor -> Set(entryId))
  for (const entry of entries) {
    const senseids = (entry.senses || []).flatMap((s) => s.senseid || []);
    for (const name of [...etymologyNames(entry), ...senseids]) {
      if (typeof name !== 'string' || !name) continue;
      if (!table.has(entry.headword)) table.set(entry.headword, new Map());
      const names = table.get(entry.headword);
      if (!names.has(name)) names.set(name, new Set());
      names.get(name).add(entry.id);
    }
  }
  return table;
}

// The anchor each morpheme was pointed at, if any.
//
// Paired on (template name, form) rather than by re-deriving which templates
// produce morphemes and in what order - both sides already carry those two
// facts, so nothing here has to know the extraction rules. idN follows the
// same positional convention as the tN meanings: the Nth content argument.
function anchorsForMorphemes(entry) {
  const found = new Map(); // morpheme object -> anchor string
  const morphemes = entry.etymologyMorphemes || [];

  for (const tpl of entry.etymologyTemplates || []) {
    const args = tpl.args || {};
    if (args['1'] !== 'yo') continue;
    const numeric = Object.keys(args)
      .filter((k) => /^\d+$/.test(k) && k !== '1')
      .sort((a, b) => Number(a) - Number(b));

    numeric.forEach((key, i) => {
      const anchor = args[`id${i + 1}`];
      const form = args[key];
      if (typeof anchor !== 'string' || !anchor || typeof form !== 'string' || !form) return;
      const candidates = morphemes.filter(
        (m) => m.form === form && m.analysisTemplate === tpl.name && !found.has(m)
      );
      if (candidates.length) found.set(candidates[0], anchor);
    });
  }
  return found;
}

// Did the etymology's own meaning for a morpheme actually pick one of the
// entries that share its spelling, or are we about to link to whichever came
// first? The UI needs the difference: telling a reader "the etymology doesn't
// say which one this is" while the pill beside it prints the meaning the
// etymology gave reads as a contradiction, and it's untrue for 934 of the
// 1,707 pills that have more than one candidate.
//
// nìtorí is the whole argument in one entry. Its etymology decomposes to
// ní ("on, at") + ti ("of") + orí ("head, reason"), and it also carries a
// shorter decomposition whose morphemes have no meanings at all. The bare
// "ní" ranks the Latin-letter-N entry first; the "ní" glossed "on, at" ranks
// the preposition first. Same spelling, same page - the meaning is doing real
// work, and only the bare one is a guess.
//
// Recomputed here rather than trusting the upstream ordering, so the pick and
// the claim we make about it always come from the same comparison.
function annotateMorphemeConfidence(entries, byId, anchorTable, danglingLog, otherToneLog) {
  const pageAnchors = buildPageAnchorTable(entries);
  for (const entry of entries) {
    const anchors = anchorsForMorphemes(entry);

    for (const m of entry.etymologyMorphemes || []) {
      const ids = (m.entryIds || []).filter((id) => byId.has(id));
      const anchor = anchors.get(m);
      if (!ids.length && !anchor) continue;

      // 1. An explicit anchor, which is a statement rather than a guess.
      if (anchor) {
        m.anchor = anchor;
        const holders = anchorTable.get(`${m.form} ${anchor}`)
          || anchorTable.get(`${(m.form || '').toLowerCase()} ${anchor}`);
        let targets = holders ? ids.filter((id) => holders.has(id)) : [];
        if (!targets.length) {
          // Not among the words spelled this way, so ask the page the link
          // opens. The candidates are replaced, not added to: they were chosen
          // by tone, and the name says it is none of them. Dìran's dì went to
          // "to bind" where the editor had written "become". Prefixes are left
          // out: they are shown as prefixes, not as links to a word.
          const affix = /^-|-$/.test(m.form);
          const onPage = affix ? null : pageAnchors.get(toneInsensitiveForm(m.form))?.get(anchor);
          targets = onPage ? [...onPage].filter((id) => id !== entry.id) : [];
          if (targets.length) {
            m.entryIds = targets;
            m.resolved = true;
            otherToneLog.push({
              entryId: entry.id,
              page: entry.headword,
              form: m.form,
              anchor,
              written: [...new Set(targets.map((id) => byId.get(id).canonicalForm.value))],
            });
          }
        }
        if (targets.length === 1) {
          m.chosenEntryId = targets[0];
          m.chosenBy = 'anchor';
          continue;
        }
        if (targets.length > 1) {
          // The anchor narrowed it; settle the remainder the usual way, but
          // only ever inside what the anchor allowed.
          const within = pickByDiscriminatingMeaning(m.gloss, targets, byId);
          m.chosenEntryId = within || targets[0];
          m.chosenBy = within ? 'anchor' : 'anchorTied';
          continue;
        }
        // A reference to a name nobody ever created. agbẹjọro does this three
        // times over - gbà id=take, ẹjọ́ id=law, rò id=think, all correct, and
        // no {{etymid}} on any of the targets. It's a dead link on Wiktionary
        // and invisible there, so it gets reported rather than dropped.
        if (ids.length) danglingLog.push({ entryId: entry.id, page: entry.headword, form: m.form, anchor });
      }

      if (ids.length < 2) continue;

      // 2. What the etymology says the root means. 3. Whichever came first.
      const winner = pickByDiscriminatingMeaning(m.gloss, ids, byId);
      m.chosenEntryId = winner || ids[0];
      // 'meaning'      - the etymology said what it means and that settled it
      // 'noMeaning'    - the etymology never said, so this is whichever came first
      // 'meaningTied'  - it said, but the meaning fits several of them equally
      m.chosenBy = winner ? 'meaning' : m.gloss ? 'meaningTied' : 'noMeaning';
    }
  }
}

// A word's parts and its parents are two readings of one fact, and until now
// only one of them could settle an argument.
//
// A morpheme left on 'meaningTied' or 'noMeaning' is a guess: several entries
// share the spelling and the etymology's own meaning did not separate them, so
// the pill links to whichever came first. But the reciprocal pass has often
// just recorded, from a completely different place in Wiktionary, which entry
// claims this word as derived from it - an editor's structured list rather than
// our reading of an etymology template. Where that back-link names exactly one
// of the candidates we were choosing between, it is better evidence than
// first-in-the-list, so it decides.
//
// It moves 20 morphemes. 12 confirm the pick, and those matter as much as the
// rest: the pill stops apologising for a choice two sources agree on. The other
// 8 change where the link points - nítorí's ní was the Latin letter N and is
// now the preposition "at, in"; bàlágà's agà was a tree hyrax and is now a
// ladder.
//
// Only an unsettled morpheme is touched. An {{etymid}} anchor is a statement
// somebody made about this exact word and outranks a back-link inferred from
// another page, so 'anchor' and 'anchorTied' are left alone - as is 'meaning',
// where the etymology already said which one it was.
function settleMorphemesByBackLink(entries, byId) {
  let settled = 0;

  for (const entry of entries) {
    const backLinks = (entry.synthesizedRelations || []).filter((r) => r.type === 'derivedFrom');
    if (!backLinks.length) continue;

    for (const m of entry.etymologyMorphemes || []) {
      if (m.chosenBy !== 'meaningTied' && m.chosenBy !== 'noMeaning') continue;
      const ids = (m.entryIds || []).filter((id) => byId.has(id));
      if (ids.length < 2) continue;

      // Every candidate any back-link names, not just the one each chose to
      // link. A back-link that is itself torn between two of our candidates
      // has not told us anything, and collapsing it to its own first pick
      // would launder that into an answer.
      const named = new Set();
      for (const rel of backLinks) {
        const candidates = rel.entryIds && rel.entryIds.length ? rel.entryIds : [rel.entryId];
        for (const id of candidates) if (ids.includes(id)) named.add(id);
      }
      if (named.size !== 1) continue;

      m.chosenEntryId = [...named][0];
      m.chosenBy = 'backLink';
      settled += 1;
    }
  }

  return settled;
}

function meaningWords(text) {
  return new Set(
    (text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean)
  );
}

function entryMeaningWords(entry) {
  const words = new Set();
  for (const sense of entry.senses || []) {
    for (const gloss of sense.glosses || []) {
      for (const w of meaningWords(gloss)) words.add(w);
    }
  }
  return words;
}

// Which candidate does a recorded meaning actually point at?
//
// Word overlap alone can't answer that, and the two obvious tokenizers both
// get it wrong in opposite directions. Filtering short words (as the dialect
// matcher does) throws away "on, at", which is the entire meaning of the
// preposition ní. Keeping everything (as the upstream ranker does) lets "to"
// match every verb in the language, so "to beat" scores against all five gbá
// entries equally and the tie looks like a match.
//
// The fix needs no stopword list, which is just as well - one would have to
// be maintained by hand and would be wrong for a dictionary where "at" is a
// definition rather than a filler. A word is only evidence if it fails to
// appear in some candidate: "to" is in all five gbá glosses so it separates
// nothing and drops out, while "at" appears in only one of the four ní
// entries and therefore means something. Self-tuning, and it says no exactly
// when the candidates really are indistinguishable on the text we have.
function pickByDiscriminatingMeaning(meaning, ids, byId) {
  if (!meaning || ids.length < 2) return null;
  const query = meaningWords(meaning);
  if (!query.size) return null;

  const candidateWords = ids.map((id) => entryMeaningWords(byId.get(id)));
  for (const word of [...query]) {
    if (candidateWords.every((words) => words.has(word))) query.delete(word);
  }
  if (!query.size) return null;

  let best = 0;
  let winner = null;
  let tied = false;
  ids.forEach((id, i) => {
    let score = 0;
    for (const w of query) if (candidateWords[i].has(w)) score++;
    if (score > best) {
      best = score;
      winner = id;
      tied = false;
    } else if (score === best && score > 0) {
      tied = true;
    }
  });
  return best > 0 && !tied ? winner : null;
}

// "Used in" arrives from kaikki-yoruba fanned out across the whole tone group:
// every kọ entry sharing a spelling gets an identical list, so kọ "to stub,
// strike, hit" and kọ "to recite" each displayed all eight words belonging to
// kọ "to write". Three sections, one list, two of them wrong.
//
// Rebuilt here as the exact inverse of the link we resolved in the other
// direction, so a word appears under the meaning it was actually attributed
// to and nowhere else. Where that attribution was a guess it stays a guess -
// but it is now one guess rather than the same guess copied across every
// homograph. Measured on kọ: the negation particle drops from 12 words to 0,
// "to stub, strike, hit" from 8 to 0, and "to recite" from 8 to the one word
// that really is built from it.
function attributeUsedIn(entries, byId) {
  const certain = new Map(); // root -> compounds we can attribute to it
  const maybe = new Map(); // root -> compounds that might belong to it

  const add = (bucket, rootId, entry, m) => {
    if (!bucket.has(rootId)) bucket.set(rootId, new Map());
    bucket.get(rootId).set(entry.id, {
      entryId: entry.id,
      text: entry.canonicalForm.value,
      provenance: 'attributed_from_etymology',
      confidence: m.chosenBy || 'single',
    });
  };

  for (const entry of entries) {
    for (const m of entry.etymologyMorphemes || []) {
      if (!m.resolved) continue;
      const ids = (m.entryIds || []).filter((id) => byId.has(id) && id !== entry.id);
      if (!ids.length) continue;

      // Attributing on evidence puts the word under one meaning. Attributing
      // on a guess must not, because being wrong then does two harms at once:
      // it files the word under a meaning it does not belong to AND hides it
      // from the one it does. So a guess is shown under every candidate,
      // labelled as uncertain, which is what the fan-out accidentally achieved
      // and the only part of it worth keeping.
      // 'backLink' belongs here for the same reason the other two do: another
      // entry's own derived list named exactly one of these candidates, so the
      // word is attributed on evidence rather than on where it sat in a list.
      // Leaving it out would stamp the new confidence onto the item and then
      // file it under every candidate anyway - settled in name only.
      const settled =
        ids.length === 1 ||
        m.chosenBy === 'meaning' ||
        m.chosenBy === 'anchor' ||
        m.chosenBy === 'backLink';
      if (settled) {
        add(certain, ids.includes(m.chosenEntryId) ? m.chosenEntryId : ids[0], entry, m);
      } else {
        for (const id of ids) add(maybe, id, entry, m);
      }
    }
  }

  for (const entry of entries) {
    const sure = certain.get(entry.id);
    const unsure = maybe.get(entry.id);
    entry.usedInCompounds = sure ? [...sure.values()] : [];
    // A word can reach the same root twice - once on evidence, once on a
    // guess - if its etymology names it more than once. Listing it under both
    // headings reads as a contradiction, and the evidence is the better
    // answer, so the definite list wins.
    entry.possiblyUsedIn = unsure
      ? [...unsure.values()].filter((c) => !sure || !sure.has(c.entryId))
      : [];
  }
}

// The gloss the etymology attaches to one specific spelling. Deliberately not
// "the first quoted gloss in etymologyText": for the ì-/à- nominalizations
// that make up most of the ambiguous cases, the first gloss belongs to the
// prefix ("nominalizing prefix"), which matches nothing and scores every
// candidate at zero. ìdá's real signal is the *second* gloss, on dá.
function etymologyGlossFor(entry, spelling) {
  for (const m of entry.etymologyMorphemes || []) {
    if (m.form === spelling && m.gloss) return m.gloss;
  }
  const text = entry.etymologyText || '';
  const re = /([^\s(]+)\s*\(\s*["“]([^"”]+)["”]\s*\)/gu;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match[1] === spelling) return match[2];
  }
  return null;
}

// Which of several identically-spelled roots did this word actually come
// from? One usable signal: the gloss the etymology gives the root, scored
// against each candidate's own definitions.
//
// The etymology-morpheme resolver upstream looks like a second signal and
// isn't one. Its homograph step filters on canonicalForm.value === m.form,
// and forms.exact IS canonicalForm.value for all 6,272 entries, so the set it
// produces is exactly the tone-exact group already grouped on here - measured
// over the whole corpus it narrows a group in 0 cases. What looks like
// disambiguation in the Component words UI is morphemesHtml displaying
// entryIds[0]; the underlying data still holds every candidate. ìdá's "dá"
// morpheme resolves to all 11 dá entries and always did.
//
// A tie or a zero score returns 'ambiguous' and keeps every candidate, which
// is the honest answer: gbígbá's etymology says "to beat" and no gbá entry
// glosses "beat" (sense 5 is "to hit, kick, slap"), so nothing here can or
// should pick one. Its sibling gbígbà resolves cleanly by the same rule.
// Corpus-wide this settles 4 of 24 ambiguous groups - neither crude English
// stemming ("beating" -> "beat") nor scoring the derived word's own gloss
// against the candidates adds a single further resolution, so the remaining
// 20 are surfaced as ambiguous rather than guessed at.
function chooseAmongHomographs(derivedEntry, candidates, byId) {
  if (candidates.length === 1) {
    return { chosen: candidates[0], ordered: candidates, method: 'unique' };
  }

  const spelling = byId.get(candidates[0])?.canonicalForm.value;
  const gloss = spelling ? etymologyGlossFor(derivedEntry, spelling) : null;

  const winner = pickByDiscriminatingMeaning(gloss, candidates, byId);
  if (winner) {
    return {
      chosen: winner,
      ordered: [winner, ...candidates.filter((id) => id !== winner)],
      method: 'glossOverlap',
    };
  }

  return { chosen: candidates[0], ordered: candidates, method: 'ambiguous' };
}

const RECIPROCAL_TYPE = {
  derivedTerms: 'derivedFrom',
  synonyms: 'synonyms',
  antonyms: 'antonyms',
  relatedTerms: 'relatedTerms',
};

const ENTRY_RELATION_FIELDS = [
  'derivedTerms', 'relatedTerms', 'synonyms', 'antonyms', 'descendants',
  'coordinateTerms', 'hyponyms', 'hypernyms',
];

// Mirrors kaikki-yoruba's SENSE_RELATION_FIELD_NAMES. Not imported: this repo
// consumes a published artifact rather than the upstream source tree, and every
// read below tolerates the field being absent, so an older release still builds.
const SENSE_RELATION_FIELDS = [
  'synonyms', 'antonyms', 'derivedTerms', 'relatedTerms',
  'coordinateTerms', 'hyponyms', 'hypernyms',
];

// Which sense-level lists earn a reciprocal, and which do not.
//
//   derivedTerms - yes. Sense-level "derived" is the same claim as entry-level
//     derived, recorded one level down, so ibùsùn should learn it comes from
//     sun when sun's own meaning says so.
//   synonyms, antonyms - yes, and they carry the source's sense index, because
//     without it the pill says "listed as a synonym of sun" and cannot say
//     which of sun's meanings, which is the attribution this whole change
//     exists to preserve. Antonymy is symmetric, so its reciprocal is exact.
//   relatedTerms - no. The lists are full of template debris: A's related list
//     is "Template:list:Latin script letters", and in's is the whole pronoun
//     paradigm, so a reciprocal would put 19 pills on every pronoun.
//   coordinateTerms, hyponyms, hypernyms - no. Directional: the inverse of a
//     hypernym is a hyponym, which needs the opposite label, not a copy.
const SENSE_RECIPROCAL_TYPE = {
  derivedTerms: 'derivedFrom',
  synonyms: 'synonyms',
  antonyms: 'antonyms',
};

/** Does `target` already declare a `field` relation pointing at `sourceId`?
 *
 * Checks both levels. Reading only the entry level - as this did while only the
 * entry level existed - synthesizes a pill that sits next to an identical
 * declared one, now that most of the real relations live on the senses. */
function declaresRelation(target, field, sourceId) {
  const declared = (list) => (list || []).some((r) => r.resolved && r.entryIds.includes(sourceId));
  if (declared(target[field])) return true;
  return (target.senses || []).some((sense) => declared(sense[field]));
}

/** The text a sense's relation lists should be disambiguated against. */
function senseMeaning(sense) {
  return (sense.glosses || []).join('; ');
}

export function synthesizeRelationships(entries) {
  const aliasIndex = buildAliasIndex(entries);
  const unresolved = [];
  const byId = new Map(entries.map((e) => [e.id, e]));

  // Resolve every relation list against the alias index - entry level, then the
  // sense level, where most of the data actually is. Same resolveList either
  // way, so the item shape, the foreign-language guard and the unresolved log
  // stay one implementation.
  //
  // relationType is prefixed for sense lists so the validation report can tell
  // the two apart; it prints the string verbatim, and "sense synonyms “yan” -
  // the dictionary has ..." reads correctly.
  for (const entry of entries) {
    for (const field of ENTRY_RELATION_FIELDS) {
      if (!entry[field]) continue;
      entry[field] = resolveList(entry[field], aliasIndex, unresolved, field, entry.id, byId);
    }
    for (const sense of entry.senses || []) {
      const meaning = senseMeaning(sense);
      for (const field of SENSE_RELATION_FIELDS) {
        if (!sense[field]) continue; // older release; nothing to resolve
        sense[field] = resolveList(
          sense[field], aliasIndex, unresolved, `sense ${field}`, entry.id, byId, meaning
        );
      }
    }
  }

  // etymologyMorphemes (resolved entryIds) and usedInCompounds arrive
  // already computed by kaikki-yoruba - not this repo's concern anymore
  // (see build/lib/loadEntries.mjs and kaikki-yoruba's own
  // src/lib/morphemeResolution.mjs, where this exact logic - tonal-exact-
  // match preference, gloss-overlap tiebreak, "used in" reciprocal
  // synthesis - now lives, shared with yoruba_student_dict_platform).

  // Synthesize reciprocal links (e.g. if A -> derivedTerms -> B, and B has
  // no reference back to A, add one to B tagged as synthesized).
  //
  // Gathered per target first rather than pushed as they're found, because
  // the case that matters is a target reached by several sources at once:
  // gbígbá is listed as a derived term by all five gbá verbs, and until all
  // five are in hand you can't tell whether that's five distinct roots or one
  // root recorded five times. Pushing eagerly threw that distinction away and
  // rendered five identical pills.
  // targetId -> Map(reciprocalField -> Map(sourceId -> sourceSenseIndex|null)).
  // null means the relation was declared by the whole entry rather than by one
  // of its meanings; a number names the meaning, so the pill can quote it.
  const pending = new Map();

  const offerReciprocal = (entry, field, reciprocalField, rel, senseIndex) => {
    if (!rel.resolved) return;
    // Only the best candidate earns a reciprocal. A spelling shared by several
    // homographs is one word's worth of claim, and fanning it out to all of them
    // is how "iye" (value, price) came to be listed as a synonym of "mother".
    // resolveList has already moved a meaning-discriminated winner to the front.
    const targetId = rel.entryIds[0];
    const target = byId.get(targetId);
    if (!target) return;
    // A word is not derived from itself. Happens when a derived term is
    // also one of the source entry's own alt forms - ẹ̀dọ̀ lists ẹ̀dọ̀ki
    // as derived while carrying ẹ̀dọ̀ki as an alt form, which is the
    // corpus's one "circular derivation".
    if (targetId === entry.id) return;
    if (declaresRelation(target, field, entry.id)) return;

    if (!pending.has(targetId)) pending.set(targetId, new Map());
    const byType = pending.get(targetId);
    if (!byType.has(reciprocalField)) byType.set(reciprocalField, new Map());
    const sources = byType.get(reciprocalField);
    // How the claim was matched travels with it. Inverting a claim states more
    // than the claim did - "lé produces ìlé" becomes "ilé comes from lé", printed
    // on ilé's page under a heading that asserts an origin - so a back-link built
    // on a tone or underdot guess has to arrive knowing it was one. Without this
    // the guess reached the reader as resolution.method 'unique', the most
    // confident value the schema has.
    // First meaning wins when a source lists the same target under several, so
    // the quoted definition is stable across builds.
    const prior = sources.get(entry.id);
    if (!prior || (prior.senseIndex === null && senseIndex !== null)) {
      sources.set(entry.id, {
        senseIndex,
        matchedBy: rel.matchedBy || 'exact',
        // What the source actually wrote. The relation's own `text` is the
        // source word, so without this the target page has no way to name the
        // spelling that was guessed at.
        claimedText: rel.text,
      });
    }
  };

  for (const entry of entries) {
    for (const [field, reciprocalField] of Object.entries(RECIPROCAL_TYPE)) {
      for (const rel of entry[field] || []) {
        offerReciprocal(entry, field, reciprocalField, rel, null);
      }
    }
    (entry.senses || []).forEach((sense, senseIndex) => {
      for (const [field, reciprocalField] of Object.entries(SENSE_RECIPROCAL_TYPE)) {
        for (const rel of sense[field] || []) {
          offerReciprocal(entry, field, reciprocalField, rel, senseIndex);
        }
      }
    });
  }

  for (const [targetId, byType] of pending) {
    const target = byId.get(targetId);
    target.synthesizedRelations = target.synthesizedRelations || [];

    for (const [reciprocalField, sourceIds] of byType) {
      // Group by the source's own spelling and part of speech. Sources in one
      // group are homographs - one word's worth of pill, with the rest
      // reachable behind it. Sources in different groups are genuinely
      // different words (a compound is derived from each of its components)
      // and each keeps its own pill.
      const groups = new Map();
      for (const sourceId of sourceIds.keys()) {
        const source = byId.get(sourceId);
        if (!source) continue;
        const key = `${source.forms.exact} ${source.pos || ''}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(sourceId);
      }

      for (const candidates of groups.values()) {
        const { chosen, ordered, method } =
          reciprocalField === 'derivedFrom'
            ? chooseAmongHomographs(target, candidates, byId)
            : {
                chosen: candidates[0],
                ordered: candidates,
                method: candidates.length > 1 ? 'ambiguous' : 'unique',
              };

        // The group is only as good as the claim behind the entry we chose.
        const chosenSource = sourceIds.get(chosen);
        const matchedBy = (chosenSource && chosenSource.matchedBy) || 'exact';

        const relation = {
          type: reciprocalField,
          entryId: chosen,
          entryIds: ordered,
          text: byId.get(chosen).canonicalForm.value,
          provenance: 'synthesized',
          resolution: { method, candidateCount: candidates.length },
        };
        // Absent rather than 'exact' on the common path: 1,380 of the 1,530
        // derived-from links are exact, and a key repeated on all of them is
        // bytes on every first load for a value the reader never sees.
        if (matchedBy !== 'exact') {
          relation.matchedBy = matchedBy;
          relation.claimedText = chosenSource.claimedText;
        }

        // Which of the source's meanings named this word. Carried so the pill
        // can read "listed as another word for sun - to roast" instead of just
        // naming sun, which on a word with eleven meanings says almost nothing.
        //
        // The index, not the text. The browser already holds the source entry, so
        // shipping the meaning too would duplicate a string it can look up -
        // 2,100 of them, which measured 34 KB brotli on a first-load artifact.
        const senseIndex = chosenSource ? chosenSource.senseIndex : null;
        if (senseIndex !== null && senseIndex !== undefined && byId.get(chosen).senses?.[senseIndex]) {
          relation.sourceSenseIndex = senseIndex;
        }

        target.synthesizedRelations.push(relation);
      }
    }
  }

  attachSiblings(entries);
  const anchorTable = buildAnchorTable(entries);
  const danglingAnchors = [];
  const otherToneAnchors = [];
  annotateMorphemeConfidence(entries, byId, anchorTable, danglingAnchors, otherToneAnchors);
  // After the reciprocal pass above, which is what makes the back-links exist,
  // and before attributeUsedIn, which files compounds by the meaning a morpheme
  // was resolved to - so a morpheme this settles is filed under the entry it
  // was settled to.
  const morphemesSettledByBackLink = settleMorphemesByBackLink(entries, byId);
  attributeUsedIn(entries, byId);

  const dialect = synthesizeDialectRelations(entries, aliasIndex, byId);

  return {
    entries,
    unresolved,
    aliasIndex,
    dialect,
    anchorTable,
    danglingAnchors,
    otherToneAnchors,
    morphemesSettledByBackLink,
  };
}

// A dialect synonym is a different lexeme used in a place, not another
// spelling of the same word, so its terms deliberately never enter the alias
// index (see spellingsForEntry in orthography.mjs - putting them there would
// make a derivedTerms reference to "ulé" resolve to "ilé" and fabricate
// links). But when a dialect form does have an entry of its own, that entry
// should say so: "Ondo dialect form of orí".
//
// This is kept apart from Wiktionary's own alt-of tagging on purpose. An
// alt-of claims two spellings are the same word; a dialect synonym claims a
// variety uses a different word. Some entries are legitimately both, and then
// both are shown rather than reconciled.
function synthesizeDialectRelations(entries, aliasIndex, byId) {
  const report = {
    entriesWithData: 0,
    sets: 0,
    terms: 0,
    distinctTerms: 0,
    resolvedTerms: 0,
    reciprocals: 0,
    skippedHomograph: 0,
    skippedUnrelatedGloss: 0,
  };
  const seenTerms = new Set();
  // (targetId -> parentId -> varieties): one relation per pair of entries, not
  // one per variety. A short dialect form like "ò" is used by dozens of
  // varieties, and emitting a separate relation for each produced 5,053
  // near-duplicate links.
  const pairs = new Map();

  for (const entry of entries) {
    const sets = entry.dialectSynonyms || [];
    if (sets.length === 0) continue;
    report.entriesWithData += 1;
    report.sets += sets.length;

    for (const set of sets) {
      for (const group of set.groups || []) {
        for (const variety of group.varieties || []) {
          const label = variety.display || variety.name;
          for (const { term } of variety.terms || []) {
            report.terms += 1;
            if (!seenTerms.has(term)) {
              seenTerms.add(term);
              report.distinctTerms += 1;
            }

            const matches = aliasIndex.get(term);
            if (!matches || matches.size === 0) continue;
            report.resolvedTerms += 1;

            // A bare spelling match is weak evidence, and dialect terms are
            // often short. Two guards, both of which the project already
            // applies elsewhere to the same ambiguity:
            //
            //   - a spelling shared by several entries can't say which one is
            //     the dialect form, so claim none of them;
            //   - the survivor must actually mean roughly the same thing.
            //     "ò" resolves to the negation particle, which is not the Àdó
            //     Èkìtì form of "wò" (to look) - it merely shares a spelling.
            if (matches.size > 1) {
              report.skippedHomograph += 1;
              continue;
            }

            const [targetId] = [...matches];
            if (targetId === entry.id) continue;
            const target = byId.get(targetId);
            if (!target) continue;

            if (glossOverlap(set.gloss, target) === 0) {
              report.skippedUnrelatedGloss += 1;
              continue;
            }

            if (!pairs.has(targetId)) pairs.set(targetId, new Map());
            const byParent = pairs.get(targetId);
            if (!byParent.has(entry.id)) {
              byParent.set(entry.id, { text: entry.canonicalForm.value, varieties: new Set() });
            }
            byParent.get(entry.id).varieties.add(label);
          }
        }
      }
    }
  }

  for (const [targetId, byParent] of pairs) {
    const target = byId.get(targetId);
    target.synthesizedRelations = target.synthesizedRelations || [];
    for (const [parentId, { text, varieties }] of byParent) {
      target.synthesizedRelations.push({
        type: 'dialectOf',
        entryId: parentId,
        text,
        varieties: [...varieties],
        provenance: 'synthesized',
      });
      report.reciprocals += 1;
    }
  }

  return report;
}

// Does a dialect set's gloss share any content word with the candidate
// entry's own definitions? Mirrors kaikki-yoruba's glossOverlapScore, which
// breaks the identical kind of homograph tie for etymology morphemes.
function glossOverlap(setGloss, entry) {
  if (!setGloss) return 0;
  const words = new Set(
    setGloss.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2)
  );
  if (words.size === 0) return 0;
  let best = 0;
  for (const sense of entry.senses || []) {
    for (const gloss of sense.glosses || []) {
      let overlap = 0;
      for (const w of gloss.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)) {
        if (words.has(w)) overlap += 1;
      }
      if (overlap > best) best = overlap;
    }
  }
  return best;
}
