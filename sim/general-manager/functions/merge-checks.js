// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const first = U($ref.checkdocument) || {};
const second = U($ref.recheckdocument); // null when no repair was needed
// END BIND

// Joins the first check with the re-check that ran after a repair, so the card shows both attempts.
if (!second || !second.checks) return { ...first, repaired: false };
const base = (first.items || []).length;
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
const have = (first.items || []).map((x) => norm(x.quote));
// A repaired quote that another reader already found word for word is the same follow-up, not a new one.
const fresh = (second.items || []).filter((it) => { const q = norm(it.quote); return !have.some((h) => h.includes(q) || q.includes(h)); });
const items2 = fresh.map((it, i) => ({ ...it, id: `A${base + i + 1}`, notes: `${it.notes} Quote corrected on the second attempt.` }));
const items = [...(first.items || []), ...items2];
const checks = [...(first.checks || []), ...(second.checks || [])];
const c1 = first.counters || {};
const c2 = second.counters || {};
const counters = {
  items_found: items.length,
  caught_by_auditor: items.filter((x) => x.found_by === 'auditor').length,
  quotes_rejected: c1.quotes_rejected || 0,
  already_done: items.filter((x) => x.already_done).length,
  needs_review: items.filter((x) => !x.verified).length + (c2.quotes_rejected || 0),
};
return {
  items, checks, counters,
  repair_requests: second.repair_requests || [],
  timing_changes: [...(first.timing_changes || []), ...(second.timing_changes || [])],
  attempt: 2,
  repaired: (second.items || []).length > 0,
  still_rejected: c2.quotes_rejected || 0,
};
