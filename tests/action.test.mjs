import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const code = readFileSync(new URL('../sim/action-manager/functions/authorize-and-pick-slot.js', import.meta.url), 'utf8')
const run = (ref) => new Function('$ref', '$env', code)(ref, {})
const slot = (id, date, status) => ({ data: { slot_id: id, department: 'Radiology', date, status } })
const mk = (o = {}) => ({
  start: { card_id: 'C1', approved_by: 'Dr A', department: 'Radiology', earliest_date: '2027-03-10' },
  loadcard: { rows: [{ data: { card_id: 'C1', patient_id: 'P1', status: 'approved' } }] },
  loadslots: { rows: [slot('a', '2027-03-10', 'taken'), slot('b', '2027-03-12', 'open'), slot('c', '2027-06-09', 'taken')] },
  loadappointments: { rows: [] },
  ...o,
})

test('not approved is refused', () => {
  const r = run(mk({ loadcard: { rows: [{ data: { card_id: 'C1', status: 'pending' } }] } }))
  assert.equal(r.ok, false)
  assert.match(r.reason, /not approved/)
})
test('first taken then open gives 2 attempts', () => {
  const r = run(mk())
  assert.equal(r.ok, true)
  assert.equal(r.attempts.length, 2)
  assert.equal(r.slot.slot_id, 'b')
  assert.equal(r.appointment.action_key, 'C1:Radiology')
})
test('existing appointment returned without booking', () => {
  const r = run(mk({ loadappointments: { rows: [{ data: { appointment_id: 'A1', action_key: 'C1:Radiology', slot_id: 'b', date: '2027-03-12' } }] } }))
  assert.equal(r.ok, true)
  assert.equal(r.already, true)
  assert.equal(r.attempts.length, 0)
})
test('three taken slots give up', () => {
  const r = run(mk({ loadslots: { rows: [slot('a', '2027-03-10', 'taken'), slot('b', '2027-03-11', 'taken'), slot('c', '2027-03-12', 'taken'), slot('d', '2027-03-13', 'open')] } }))
  assert.equal(r.ok, false)
  assert.equal(r.reason, 'no open slot within 3 attempts')
  assert.equal(r.attempts.length, 3)
})

test('a slot another card already booked is treated as a conflict', async () => {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../sim/action-manager/functions/authorize-and-pick-slot.js', import.meta.url), 'utf8');
  const run = new Function('$ref', '$env', code);
  const out = run({
    start: { card_id: 'C-2', approved_by: 'Dr A', department: 'Radiology', earliest_date: '2027-03-10' },
    loadcard: { rows: [{ data: { card_id: 'C-2', status: 'approved', patient_id: 'P-2' } }] },
    loadslots: { rows: [
      { data: { slot_id: 'R-1', department: 'Radiology', date: '2027-03-12', status: 'open' } },
      { data: { slot_id: 'R-2', department: 'Radiology', date: '2027-03-15', status: 'open' } },
    ] },
    loadappointments: { rows: [{ data: { card_id: 'C-1', slot_id: 'R-1', action_key: 'C-1:Radiology' } }] },
  }, {});
  assert.equal(out.ok, true);
  assert.equal(out.slot.slot_id, 'R-2');
  assert.equal(out.attempts.length, 2);
});
