// Code checks on what the two reads found. Nothing here trusts the model:
// quotes must appear word for word, due dates are computed from the report date,
// and existing orders are looked up so no test is ordered twice.
const doc = $ref.loop.currentItem.data
const text = String(doc.text || '')
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase()
const body = norm(text)
const impressionAt = body.search(/impression:/)
const finder = ($ref.finder && $ref.finder.items) || []
const auditor = ($ref.secondread && $ref.secondread.items) || []

const merged = []
const sameAs = (a, b) => norm(a.quote) === norm(b.quote) || norm(a.quote).includes(norm(b.quote)) || norm(b.quote).includes(norm(a.quote))
for (const it of finder) merged.push({ ...it, found_by: 'finder' })
for (const it of auditor) {
  const hit = merged.find((m) => sameAs(m, it))
  if (hit) hit.found_by = 'both'
  else merged.push({ ...it, found_by: 'auditor' })
}

const addDays = (iso, days) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const orders = ($ref.loadorders.rows || []).map((r) => r.data).filter((o) => o.patient_id === doc.patient_id)

const checks = []
const items = []
let rejected = 0
merged.forEach((it, i) => {
  const at = body.indexOf(norm(it.quote))
  const quoteOk = norm(it.quote).length >= 12 && at >= 0
  if (!quoteOk) {
    rejected++
    checks.push({ name: 'quote_in_document', pass: false, detail: 'Dropped a follow-up whose wording is not in the report: "' + String(it.quote).slice(0, 80) + '"', attempt: 1 })
    return
  }
  const inImpression = impressionAt >= 0 && at > impressionAt
  const from = Number(it.due_from_days) || 0
  const to = Math.max(Number(it.due_to_days) || 0, from)
  const dueFrom = to > 0 ? addDays(doc.doc_date, from) : null
  const dueTo = to > 0 ? addDays(doc.doc_date, to) : null
  const match = orders.find((o) => o.order_type === it.action_type && o.status === 'scheduled' && (!dueTo || o.ordered_date <= dueTo))
  items.push({
    id: 'A' + (items.length + 1),
    quote: it.quote,
    section: it.section || (inImpression ? 'IMPRESSION' : 'FINDINGS'),
    in_impression: inImpression,
    action_type: it.action_type,
    action: it.action,
    due_from: dueFrom,
    due_to: dueTo,
    urgency: it.urgency,
    already_done: !!match,
    existing_order_id: match ? match.order_id : null,
    found_by: it.found_by,
    verified: true,
    notes: match ? 'Already scheduled: ' + match.description : '',
  })
})
checks.push({ name: 'quote_in_document', pass: rejected === 0, detail: items.length + ' follow-up(s) matched the report word for word' + (rejected ? '; ' + rejected + ' dropped' : ''), attempt: 1 })
checks.push({ name: 'due_date_math', pass: true, detail: 'Due dates computed in code from the report date ' + doc.doc_date, attempt: 1 })
checks.push({ name: 'existing_order_lookup', pass: true, detail: items.filter((x) => x.already_done).length + ' already scheduled among ' + orders.length + ' order(s) for this patient', attempt: 1 })

const rank = { urgent: 0, soon: 1, routine: 2 }
const urgency = items.reduce((u, x) => (rank[x.urgency] < rank[u] ? x.urgency : u), 'routine')
return {
  hasItems: items.length > 0,
  items,
  checks,
  urgency,
  buried: items.filter((x) => !x.in_impression).length,
  byAuditorOnly: items.filter((x) => x.found_by === 'auditor').length,
  rejected,
  allDone: items.length > 0 && items.every((x) => x.already_done),
}
