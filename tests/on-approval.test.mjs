import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const code = readFileSync(new URL('../sim/on-approval/functions/plan-booking.js', import.meta.url), 'utf8')
const run = (row, startId = null) => {
  const $ref = { cardupdated: { row }, loadcard: null, start: { card_id: startId } }
  return new Function('$ref', '$env', code)($ref, {})
}
const img = { action_type: 'imaging', due_from: '2026-12-20', already_done: false }

test('not approved is skipped', () => {
  const r = run({ card_id: 'C1', status: 'pending', items: [img] })
  assert.equal(r.go, false)
})
test('approved imaging gives Radiology and due_from', () => {
  const r = run({ id: 'x', data: { card_id: 'C1', status: 'approved', items: [img] } })
  assert.deepEqual(r, { go: true, card_id: 'C1', department: 'Radiology', earliest_date: '2026-12-20', approved_by: 'doctor (dashboard approval)', planned_step: 'Email the patient to arrange: imaging at Radiology', patient_id: null, doc_id: null, summary: '', status: 'approved', now: r.now })
})
test('items as JSON string work', () => {
  const lab = { action_type: 'lab', due_from: '2026-12-22', already_done: false }
  const r = run({ card_id: 'C2', status: 'edited', items: JSON.stringify([lab]) })
  assert.equal(r.go, true)
  assert.equal(r.department, 'Laboratory')
})
test('all items done is skipped', () => {
  const r = run({ card_id: 'C3', status: 'approved', items: [{ ...img, already_done: true }] })
  assert.equal(r.go, false)
  assert.equal(r.reason, 'no open imaging or lab item with a date')
})

test('plan booking returns planned_step and card fields', () => {
  const r = run({ card_id: 'C1', patient_id: 'P1', doc_id: 'D1', summary: 'S', status: 'approved', items: [{ ...img, action: 'CT chest' }] })
  assert.equal(r.planned_step, 'Email the patient to arrange: CT chest at Radiology')
  assert.equal(r.patient_id, 'P1')
  assert.equal(r.doc_id, 'D1')
  assert.equal(r.summary, 'S')
})

const hcode = readFileSync(new URL('../sim/on-approval/functions/history-check.js', import.meta.url), 'utf8')
const hrun = (note) => new Function('$ref', '$env', hcode)({ contextupdater: { history_note: note, source_doc_id: 'WRONG' }, planbooking: { result: { patient_id: 'P1', doc_id: 'D1' } } }, {})
test('history check refuses empty note', () => {
  assert.equal(hrun('   ').ok, false)
})
test('history check trims long note', () => {
  const r = hrun('x'.repeat(500))
  assert.equal(r.ok, true)
  assert.ok(r.row.note.length <= 400)
})
test('history check forces source to card doc_id', () => {
  const r = hrun('Booked.')
  assert.equal(r.row.source, 'D1')
  assert.equal(r.row.patient_id, 'P1')
  assert.equal(r.row.run_id, 'on-approval')
})
