function parseJson(v, fallback) {
  if (v === null || v === undefined) return fallback
  if (typeof v === 'string') {
    try { return JSON.parse(v) } catch (e) { return fallback }
  }
  return v
}
function rowData(r) { return (r && r.data) ? r.data : (r || {}) }
function dayNum(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''))
  if (!m) return null
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000)
}
let asOf = null
try { asOf = $ref.start.as_of } catch (e) { asOf = null }
const asOfStr = (typeof asOf === 'string' && dayNum(asOf) !== null) ? asOf.slice(0, 10) : new Date().toISOString().slice(0, 10)
const today = dayNum(asOfStr)
let cardRows = []
try { cardRows = $ref.querycards.rows } catch (e) { cardRows = [] }
let docRows = []
try { docRows = $ref.querydocuments.rows } catch (e) { docRows = [] }
const cards = parseJson(cardRows, []).map(rowData)
const docs = parseJson(docRows, []).map(rowData)

const dueSoon = [], overdue = [], tooLong = [], needsReview = []
for (const c of cards) {
  const items = parseJson(c.items, [])
  const open = (Array.isArray(items) ? items : []).filter((i) => i && i.already_done === false || (i && !i.already_done))
  if (c.status === 'waiting') {
    const soon = open.find((i) => { const d = dayNum(i.due_from); return d !== null && d >= today && d <= today + 14 })
    if (soon) dueSoon.push({ card_id: c.card_id, case_id: c.case_id, doc_id: c.doc_id, due_from: soon.due_from, action: soon.action })
    const late = open.find((i) => { const d = dayNum(i.due_to); return d !== null && d < today })
    if (late) overdue.push({ card_id: c.card_id, case_id: c.case_id, doc_id: c.doc_id, due_to: late.due_to, action: late.action })
    const created = dayNum(c.created_at)
    if (created !== null && today - created > 7) tooLong.push({ card_id: c.card_id, case_id: c.case_id, created_at: c.created_at })
  } else if (c.status === 'needs_review') {
    needsReview.push({ card_id: c.card_id, case_id: c.case_id, doc_id: c.doc_id })
  }
}
const cardDocs = new Set(cards.map((c) => c.doc_id))
const cardCases = new Set(cards.map((c) => c.case_id))
const unprocessed = docs
  .filter((d) => !cardDocs.has(d.doc_id) && !cardCases.has(d.case_id))
  .map((d) => d.doc_id)

const counts = {
  due_soon: dueSoon.length,
  overdue: overdue.length,
  waiting_too_long: tooLong.length,
  needs_review: needsReview.length,
  unprocessed_documents: unprocessed.length,
}
const summary = `As of ${asOfStr}: ${counts.overdue} overdue, ${counts.due_soon} due soon, ${counts.waiting_too_long} waiting over 7 days, ${counts.needs_review} need review, ${counts.unprocessed_documents} unprocessed documents.`
return {
  checked_at: new Date().toISOString(),
  as_of: asOfStr,
  ...counts,
  summary,
  detail: { due_soon: dueSoon, overdue, waiting_too_long: tooLong, needs_review: needsReview, unprocessed_documents: unprocessed },
}
