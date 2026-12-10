// Names this run and checks the input before any model is called.
const caseId = String($ref.start.caseId || '').trim()
if (!caseId) throw new Error('caseId is required, for example "case-J"')
const docs = ($ref.loadreports.rows || []).length
if (docs === 0) throw new Error('No reports found for ' + caseId + ' in fp_documents')
const rules = ($ref.loadlessons.rows || [])
  .map((r) => r.data)
  .filter((r) => r.active !== false)
  .map((r) => ({ rule_id: r.rule_id, rule: r.rule, applies_when: r.applies_when }))
return {
  runId: 'RUN-' + caseId.replace(/^case-/, '').toUpperCase() + '-' + Date.now().toString(36).toUpperCase(),
  caseId,
  startedAt: new Date().toISOString(),
  docs,
  rules,
}
