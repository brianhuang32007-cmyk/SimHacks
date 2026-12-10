// Totals the run from the cards this run wrote, and writes one fp_runs row with a plain log.
const run = $ref.makerun.result
const cards = ($ref.loadruncards.rows || []).map((r) => r.data)
const items = cards.flatMap((c) => c.items || [])
const log = [{ at: run.startedAt, step: 'plan', detail: 'Loaded ' + run.rules.length + ' lessons and ' + run.docs + ' reports for ' + run.caseId }]
for (const c of cards) {
  log.push({ at: c.created_at, step: 'prepare', detail: 'Card ready for ' + c.patient_label + ' (' + (c.items || []).length + ' follow-up(s), ' + c.status + ')', doc_id: c.doc_id })
}
const finishedAt = new Date().toISOString()
log.push({ at: finishedAt, step: 'finish', detail: cards.length + ' cards from ' + run.docs + ' reports' })
return {
  row: {
    run_id: run.runId,
    case_id: run.caseId,
    status: 'completed',
    started_at: run.startedAt,
    finished_at: finishedAt,
    docs_total: run.docs,
    cards: cards.length,
    items_found: items.length,
    caught_by_auditor: items.filter((i) => i.found_by === 'auditor').length,
    quotes_rejected: cards.reduce((n, c) => n + (c.checks || []).filter((k) => k.name === 'quote_in_document' && !k.pass).length, 0),
    repaired: 0,
    already_done: cards.filter((c) => c.status === 'already_done').length,
    needs_review: cards.filter((c) => c.status === 'needs_review').length,
    rules_loaded: run.rules.length,
    rules_applied: cards.reduce((n, c) => n + (c.rules_applied || []).length, 0),
    log,
  },
}
