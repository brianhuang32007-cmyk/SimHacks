// BIND
const agentOut = $ref.contextupdater || {};
const plan = ($ref.planbooking && $ref.planbooking.result) || $ref.planbooking || {};
// END BIND

const note = String(agentOut.history_note || '').trim().slice(0, 400).trim();
if (!note) return { ok: false, reason: 'history note is empty', row: null };
return {
  ok: true,
  row: {
    patient_id: plan.patient_id || null,
    note,
    source: plan.doc_id || null,
    run_id: 'on-approval',
    created_at: new Date().toISOString(),
  },
};
