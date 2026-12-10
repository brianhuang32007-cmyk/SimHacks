// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const checked = U($ref.mergechecks) || {};
const item = $ref.parallel.currentItem;
// END BIND

// Decides, in code, whether the Arbitrator or the Investigator is needed for this document.
const items = checked.items || [];
// Disputed: only one of the two readers listed it.
const disputed = items.filter((x) => x.found_by && x.found_by !== 'both').map((x) => ({ id: x.id, quote: x.quote, section: x.section, action: x.action, listed_by: x.found_by }));
// Unmatched order: code saw a same-type order placed before the document and did not count it.
const unmatched = items
  .filter((x) => /exists but was ordered before the report and was not matched/.test(String(x.notes || '')))
  .map((x) => ({ id: x.id, quote: x.quote, action: x.action, action_type: x.action_type, due_from: x.due_from, due_to: x.due_to }));
return {
  disputed, unmatched,
  disputed_count: disputed.length,
  unmatched_count: unmatched.length,
  orders: (item.orders || []),
};
