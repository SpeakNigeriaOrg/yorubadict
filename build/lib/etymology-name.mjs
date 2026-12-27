// build/lib/etymology-name.mjs
//
// The name an editor gave an etymology section on Wiktionary, wherever they
// wrote it.
//
// {{etymid|yo|thirty}} is the plain way. {{ety|yo|id=thirty|...}} and its longer
// spelling {{etymon}} set the same link target through their id, so a section
// that has one needs no {{etymid}} - and reading only {{etymid}} would call it
// unnamed. One place answers the question so the anchor table, the addresses,
// the edit list and the report cannot disagree about it.

const WITH_ID = new Set(['ety', 'etymon']);

/** The name this one template sets, or null. */
export function nameFromTemplate(tpl) {
  const args = tpl?.args || {};
  if (args['1'] !== 'yo') return null;
  const name = tpl.name === 'etymid' ? args['2'] : WITH_ID.has(tpl.name) ? args.id : null;
  return typeof name === 'string' && name.trim() ? name.trim() : null;
}

/** Every name set in this entry's etymology, {{etymid}} first. */
export function etymologyNames(entry) {
  const templates = entry?.etymologyTemplates || [];
  const ordered = [
    ...templates.filter((t) => t.name === 'etymid'),
    ...templates.filter((t) => WITH_ID.has(t.name)),
  ];
  return [...new Set(ordered.map(nameFromTemplate).filter(Boolean))];
}

/** The name to use when one is wanted, or null. */
export function etymologyName(entry) {
  return etymologyNames(entry)[0] ?? null;
}
