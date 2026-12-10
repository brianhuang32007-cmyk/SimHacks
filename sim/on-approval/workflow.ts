// @sim-sdk 1
import {
  childWorkflow,
  codeFile,
  condition,
  fn,
  js,
  response,
  runWorkflow,
  table,
  trigger,
  workflow,
} from '@sim/workflow-sdk'

export default workflow(
  'Frontpage On Approval',
  {
    description:
      'When a card in fp_cards is approved or edited, starts the Action Manager to book a sandbox appointment. Can also be started by hand with a card_id.',
  },
  () => {
    const start = trigger.start('Start', { inputFormat: { card_id: 'string' } })
    const cardupdated = trigger.table.newRow('Card Updated', {
      tableId: table('fp_cards'),
      eventType: 'update',
      watchColumns: ['status'],
    })
    const loadcard = table.queryRows('Load card', {
      tableId: table('fp_cards'),
      filterInput: { all: [{ op: 'eq', field: 'card_id', value: start.card_id }] },
    })
    start.to(loadcard)
    const plan = fn('Plan booking', { code: codeFile('./functions/plan-booking.js') })
    cardupdated.to(plan)
    loadcard.to(plan)
    const gate = condition('Go', { yes: js`${plan.result.go} === true`, else: true })
    plan.to(gate)
    const runam = runWorkflow('Run Action Manager', {
      workflowId: childWorkflow('frontpage-action-manager'),
      inputMapping: {
        card_id: plan.result.card_id,
        department: plan.result.department,
        approved_by: plan.result.approved_by,
        earliest_date: plan.result.earliest_date,
      },
    })
    gate.yes.to(runam)
    const started = response('Started', {
      body: {
        started: true,
        reason: 'approved card sent to Action Manager',
        booking: runam.result,
      },
    })
    runam.to(started)
    const skipped = response('Skipped', {
      body: { started: false, reason: plan.result.reason, booking: null },
    })
    gate.else.to(skipped)
    const failed = response('Failed', {
      body: { started: false, reason: runam.error, booking: null },
      status: 500,
    })
    runam.onError(failed)
    const badplan = response('Plan Failed', {
      body: { started: false, reason: plan.errorMessage, booking: null },
      status: 422,
    })
    plan.onError(badplan)
  }
)
