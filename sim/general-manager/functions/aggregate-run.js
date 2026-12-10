// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const split = U($ref.splitcase) || {};
const cr = U($ref.collectresults) || {};
const branches = cr.branches || [];
const pick = (b) => {
  const arr = Array.isArray(b) ? b : [b];
  for (const o of arr) { const v = U(o); if (v && typeof v === 'object' && 'card_ok' in v) return v; }
  return null;
};
const results = branches.map(pick).filter(Boolean);
const run_id = split.run_id;
const case_id = split.case_id;
const started_at = split.started_at;
const finished_at = new Date().toISOString();
const rules_loaded = split.rules_loaded || 0;
const log = results.map((r) => ({
  at: finished_at,
  step: r.failed ? 'failed' : r.card ? 'card' : 'no follow-up',
  detail: `${r.doc_id}: ` + (r.failed ? r.error : r.card ? `${(r.card.items || []).length} item(s), status ${r.card.status}${r.repaired ? ', repaired after a rejected quote' : ''}` : 'no follow-up found'),
}));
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
run.docs_total = split.docs_total || rs.length;
run.status = results.length === (split.docs_total || results.length) ? 'completed' : 'failed';
const history = cards.map((c) => ({
  patient_id: c.patient_id,
  note: `${String(c.created_at).slice(0, 10)}, ${c.doc_id}: ${c.summary} Card status: ${c.status}.`,
  source: c.doc_id,
  run_id,
  created_at: finished_at,
}));
return { run, cards, history, failed_docs: rs.filter((r) => r.failed).map((r) => r.doc_id), branches_seen: branches.length };
