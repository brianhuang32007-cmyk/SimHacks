// @sim-sdk 1
import {
  childWorkflow,
  fn,
  js,
  response,
  runWorkflow,
  t,
  table,
  trigger,
  workflow,
} from '@sim/workflow-sdk'

export default workflow(
  'Frontpage On Upload',
  {
    description:
      'Runs the Frontpage General Manager for one newly inserted document, or for a whole case when started by hand.',
  },
  () => {
    const start = trigger.start('Start', {
      inputFormat: { case_id: 'string', as_of: 'string', doc_id: 'string' },
    })
    const upload = trigger.table.newRow('Document Inserted', {
      tableId: table('fp_documents'),
      eventType: 'insert',
    })
    const pick = fn('Pick Case', {
      code: js`const r = ${upload.row};
      const row = (r && r.data) || r || {};
      return {
        case_id: row.case_id ?? ${start.case_id} ?? null,
        doc_id: row.doc_id ?? ${start.doc_id} ?? '',
        as_of: ${start.as_of} || new Date().toISOString().slice(0, 10)
      }`,
    })
    start.to(pick)
    upload.to(pick)
    const gm = runWorkflow('Run General Manager', {
      workflowId: childWorkflow('frontpage-general-manager'),
      inputMapping: {
        as_of: pick.result.as_of,
        case_id: pick.result.case_id,
        doc_id: pick.result.doc_id,
      },
    })
    pick.to(gm)
    const done = response('Done', {
      body: {
        ok: true,
        case_id: t`${pick.result.case_id}`,
        as_of: t`${pick.result.as_of}`,
        summary: gm.result,
      },
    })
    gm.to(done)
    const failed = response('Failed', { body: { ok: false, error: gm.error }, status: 500 })
    gm.onError(failed)
    const badPick = response('Pick Failed', {
      body: { ok: false, error: pick.errorMessage },
      status: 422,
    })
    pick.onError(badPick)
  }
)
