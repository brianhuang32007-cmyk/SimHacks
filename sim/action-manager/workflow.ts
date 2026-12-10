// @sim-sdk 1
import { codeFile, condition, fn, js, response, table, trigger, workflow } from '@sim/workflow-sdk'

export default workflow(
  'Frontpage Action Manager',
  {
    description:
      'Books a sandbox follow-up appointment after approval, survives a slot conflict, and verifies by read-back.',
  },
  () => {
    const start = trigger.start('Start', {
      inputFormat: {
        card_id: 'string',
        approved_by: 'string',
        department: 'string',
        earliest_date: 'string',
      },
    })
    const loadcard = table.queryRows('Load card', {
      tableId: table('fp_cards'),
      filterInput: { all: [{ op: 'eq', field: 'card_id', value: start.card_id }] },
    })
    start.to(loadcard)
    const loadslots = table.queryRows('Load slots', { tableId: table('fp_slots') })
    loadcard.to(loadslots)
    const loadappointments = table.queryRows('Load appointments', {
      // All appointments, so a slot another card already holds is never given out twice.
      tableId: table('fp_appointments'),
      limit: 1000,
    })
    loadslots.to(loadappointments)
    const pick = fn('Authorize and pick slot', {
      code: codeFile('./functions/authorize-and-pick-slot.js'),
    })
    loadappointments.to(pick)
    const gate = condition('Should book', {
      book: js`${pick.result.ok} === true && ${pick.result.already} !== true`,
      else: true,
    })
    pick.to(gate)
    const book = table.insertRow('Book appointment', {
      tableId: table('fp_appointments'),
      data: {
        appointment_id: pick.result.appointment.appointment_id,
        card_id: pick.result.appointment.card_id,
        patient_id: pick.result.appointment.patient_id,
        slot_id: pick.result.appointment.slot_id,
        date: pick.result.appointment.date,
        department: pick.result.appointment.department,
        action_key: pick.result.appointment.action_key,
        status: pick.result.appointment.status,
        attempts: pick.result.appointment.attempts,
        created_at: pick.result.appointment.created_at,
      },
    })
    gate.book.to(book)
    const readback = table.queryRows('Read back', {
      tableId: table('fp_appointments'),
      filterInput: {
        all: [{ op: 'eq', field: 'action_key', value: pick.result.appointment.action_key }],
      },
    })
    book.to(readback)
    const verify = fn('Verify receipt', { code: codeFile('./functions/verify-receipt.js') })
    readback.to(verify)
    const outcome = fn('Pick outcome', {
      code: js`
        const verified = ${verify.result.verified} ?? false
        const already = ${pick.result.already} === true
        const apptId = ${verify.result.appointment_id} ?? (${pick.result.appointment} ? ${pick.result.appointment}.appointment_id : null)
        return {
          ok: ${pick.result.ok} === true && (already || verified === true),
          verified: already ? true : verified === true,
          already: already,
          appointment_id: apptId,
          date: ${pick.result.slot} ? ${pick.result.slot}.date : null,
          attempts: ${pick.result.attempts} ?? [],
          reason: ${pick.result.ok} !== true ? ${pick.result.reason} : (already ? 'already booked' : (verified === true ? 'booked and verified' : 'read-back did not match')),
        }
      `,
    })
    gate.else.to(outcome)
    verify.to(outcome)
    const done = response('Respond', {
      body: {
        ok: outcome.result.ok,
        verified: outcome.result.verified,
        already: outcome.result.already,
        appointment_id: outcome.result.appointment_id,
        date: outcome.result.date,
        attempts: outcome.result.attempts,
        reason: outcome.result.reason,
      },
    })
    outcome.to(done)
    const failed = response('Respond Failed', {
      body: {
        ok: false,
        verified: false,
        already: false,
        appointment_id: null,
        date: null,
        attempts: [],
        reason: 'step failed',
      },
      status: 500,
    })
    loadcard.onError(failed)
    loadslots.onError(failed)
    loadappointments.onError(failed)
    pick.onError(failed)
    book.onError(failed)
    readback.onError(failed)
    verify.onError(failed)
  }
)
