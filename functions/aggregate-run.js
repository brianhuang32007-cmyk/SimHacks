// BIND (provisional names; rename when wiring)
const results = $ref.eachdoc.results.map((r) => (Array.isArray(r) ? r[0] : r));
const run_id = $ref.start.run_id;
const case_id = $ref.start.case_id;
const started_at = $ref.start.started_at;
const finished_at = $ref.finish.finished_at || new Date().toISOString();
const rules_loaded = $ref.loadcase.rules_loaded || 0;
const log = $ref.finish.log || [];
// END BIND

const rs = (results || []).filter(Boolean);
const cards = rs.map((r) => r.card).filter(Boolean);
const sum = (k) => rs.reduce((s, r) => s + ((r.counters && r.counters[k]) || 0), 0);
const run = {
  run_id, case_id, status: 'completed', started_at, finished_at,
  docs_total: rs.length,
  cards: cards.length,
  items_found: sum('items_found'),
  caught_by_auditor: sum('caught_by_auditor'),
  quotes_rejected: sum('quotes_rejected'),
  repaired: rs.filter((r) => r.repaired).length,
  already_done: cards.filter((c) => c.status === 'already_done').length,
  needs_review: cards.filter((c) => c.status === 'needs_review').length,
  rules_loaded: Number(rules_loaded) || 0,
  rules_applied: cards.reduce((s, c) => s + (c.rules_applied || []).length, 0),
  log,
};
return { run };
