// Validates the prepared card in code and shapes the fp_cards row.
const doc = $ref.loop.currentItem.data
const run = $ref.makerun.result
const chk = $ref.checkitems.result
const prep = $ref.preparer || {}
const patients = ($ref.loadpatients.rows || []).map((r) => r.data)
const p = patients.find((x) => x.patient_id === doc.patient_id) || {}
const checks = [...chk.checks]
const summary = String(prep.summary || '').trim()
checks.push({ name: 'summary_length', pass: summary.length > 0 && summary.length <= 260, detail: summary.length + ' characters', attempt: 1 })
const scary = /\b(cancer|malignan|tumou?r|death|die)\b/i.test(String(prep.email_body || ''))
checks.push({ name: 'email_safe_wording', pass: !scary, detail: scary ? 'Patient message uses alarming words; marked for a careful read' : 'Patient message uses calm words', attempt: 1 })
const known = new Set(run.rules.map((r) => r.rule_id))
const applied = (prep.rules_applied || []).filter((r) => known.has(r.rule_id))
checks.push({ name: 'rule_ids_exist', pass: applied.length === (prep.rules_applied || []).length, detail: applied.length + ' lesson(s) applied', attempt: 1 })
const needsReview = checks.some((c) => !c.pass)
return {
  row: {
    card_id: run.runId.replace(/^RUN-/, 'C-') + '-' + doc.doc_id.split('-').pop(),
    run_id: run.runId,
    case_id: run.caseId,
    doc_id: doc.doc_id,
    patient_id: doc.patient_id,
    patient_label: (p.name || doc.patient_id) + (p.age ? ', ' + p.age : ''),
    urgency: chk.urgency,
    summary,
    items: chk.items,
    order_draft: String(prep.order_draft || ''),
    email_subject: String(prep.email_subject || ''),
    email_body: String(prep.email_body || ''),
    booking: String(prep.booking || ''),
    checks,
    rules_applied: applied,
    status: chk.allDone ? 'already_done' : needsReview ? 'needs_review' : 'waiting',
    doctor_note: '',
    created_at: new Date().toISOString(),
    labels: [],
  },
}
