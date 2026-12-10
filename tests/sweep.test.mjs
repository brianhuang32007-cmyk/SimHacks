import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const code = readFileSync(new URL('../sim/tracking-monitor/functions/sweep.js', import.meta.url), 'utf8')

function sweep(cards, docs, asOf) {
  const $ref = {
    start: asOf ? { as_of: asOf } : null,
    querycards: { rows: cards.map((data, i) => ({ id: 'r' + i, data })) },
    querydocuments: { rows: docs.map((data, i) => ({ id: 'd' + i, data })) },
  }
  return new Function('$ref', '$env', code)($ref, {})
}
const item = (o = {}) => ({ id: 'A1', already_done: false, due_from: '2027-01-01', due_to: '2027-06-01', ...o })
const card = (o = {}) => ({ card_id: 'C1', case_id: 'case-A', doc_id: 'D-1', status: 'waiting', created_at: '2026-12-08T00:00:00Z', items: [item()], ...o })

test('due_soon: open item due_from within 14 days after as_of', () => {
  const r = sweep([card({ items: [item({ due_from: '2026-12-20' })] }), card({ card_id: 'C2', items: [item({ due_from: '2026-12-30' })] })], [], '2026-12-09')
  assert.equal(r.due_soon, 1)
  assert.equal(r.detail.due_soon[0].card_id, 'C1')
})
test('due_soon ignores already_done items and non-waiting cards', () => {
  const r = sweep([card({ items: [item({ due_from: '2026-12-20', already_done: true })] }), card({ card_id: 'C2', status: 'approved', items: [item({ due_from: '2026-12-20' })] })], [], '2026-12-09')
  assert.equal(r.due_soon, 0)
})
test('overdue: due_to before as_of; items as JSON string', () => {
  const r = sweep([card({ items: JSON.stringify([item({ due_to: '2026-12-01' })]) }), card({ card_id: 'C2', items: JSON.stringify([item({ due_to: '2026-12-09' })]) })], [], '2026-12-09')
  assert.equal(r.overdue, 1)
  assert.equal(r.detail.overdue[0].card_id, 'C1')
})
test('waiting_too_long: created more than 7 days before as_of', () => {
  const r = sweep([card({ created_at: '2026-12-01T00:00:00Z' }), card({ card_id: 'C2', created_at: '2026-12-02T00:00:00Z' })], [], '2026-12-09')
  assert.equal(r.waiting_too_long, 1)
})
test('needs_review counts needs_review cards', () => {
  const r = sweep([card({ status: 'needs_review' }), card({ card_id: 'C2' })], [], '2026-12-09')
  assert.equal(r.needs_review, 1)
})
test('unprocessed_documents: docs in a case with no card', () => {
  const docs = [{ doc_id: 'D-1', case_id: 'case-A' }, { doc_id: 'D-2', case_id: 'case-A' }, { doc_id: 'D-9', case_id: 'case-J' }]
  const r = sweep([card()], docs, '2026-12-09')
  assert.deepEqual(r.detail.unprocessed_documents, ['D-9'])
  assert.equal(r.unprocessed_documents, 1)
  assert.match(r.summary, /1 unprocessed/)
})
test('as_of defaults to today (UTC) when missing', () => {
  const r = sweep([], [], null)
  assert.equal(r.as_of, new Date().toISOString().slice(0, 10))
})
