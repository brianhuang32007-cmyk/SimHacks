// @sim-sdk 1
import { codeFile, fn, response, t, table, trigger, workflow } from '@sim/workflow-sdk'

export default workflow(
  'Frontpage Tracking Monitor',
  {
    description:
      'Background monitor: reports follow-ups that are due, overdue, stale or unprocessed. No AI model.',
  },
  () => {
    const start = trigger.start('Start', { inputFormat: { as_of: 'string' } })
    const every5 = trigger.schedule('Every 5 Minutes', {
      scheduleType: 'minutes',
      minutesInterval: 5,
    })
    const daily = trigger.schedule('Daily 7am', { dailyTime: '07:00', timezone: 'UTC' })
    const cards = table.queryRows('Query Cards', { tableId: table('fp_cards'), limit: 500 })
    start.to(cards)
    every5.to(cards)
    daily.to(cards)
    const docs = table.queryRows('Query Documents', { tableId: table('fp_documents'), limit: 500 })
    cards.to(docs)
    const sweep = fn('Sweep', { code: codeFile('./functions/sweep.js') })
    docs.to(sweep)
    const save = table.insertRow('Save Monitor Row', {
      tableId: table('fp_monitor'),
      data: {
        checked_at: t`${sweep.result.checked_at}`,
        as_of: t`${sweep.result.as_of}`,
        due_soon: sweep.result.due_soon,
        overdue: sweep.result.overdue,
        waiting_too_long: sweep.result.waiting_too_long,
        needs_review: sweep.result.needs_review,
        unprocessed_documents: sweep.result.unprocessed_documents,
        summary: t`${sweep.result.summary}`,
        detail: sweep.result.detail,
      },
    })
    sweep.to(save)
    const done = response('Respond', {
      body: {
        as_of: t`${sweep.result.as_of}`,
        due_soon: sweep.result.due_soon,
        overdue: sweep.result.overdue,
        waiting_too_long: sweep.result.waiting_too_long,
        needs_review: sweep.result.needs_review,
        unprocessed_documents: sweep.result.unprocessed_documents,
        summary: t`${sweep.result.summary}`,
      },
    })
    save.to(done)
    const failCards = response('Respond Cards Failed', {
      body: { ok: false, failed_step: 'Query Cards', error: cards.error },
      status: 500,
    })
    cards.onError(failCards)
    const failDocs = response('Respond Documents Failed', {
      body: { ok: false, failed_step: 'Query Documents', error: docs.error },
      status: 500,
    })
    docs.onError(failDocs)
    const failSweep = response('Respond Sweep Failed', {
      body: { ok: false, failed_step: 'Sweep', error: sweep.errorMessage },
      status: 500,
    })
    sweep.onError(failSweep)
    const failSave = response('Respond Save Failed', {
      body: { ok: false, failed_step: 'Save Monitor Row', error: save.error },
      status: 500,
    })
    save.onError(failSave)
  }
)
