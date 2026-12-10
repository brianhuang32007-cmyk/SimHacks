// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const documents = rowsOf($ref.loaddocuments);
const patients = rowsOf($ref.loadpatients);
const orders = rowsOf($ref.loadorders);
const rules = rowsOf($ref.loadmemory);
const history = rowsOf($ref.loadhistory); // per-patient notes from earlier runs
const case_id = ($ref.start && $ref.start.case_id) || '';
const started_at = new Date().toISOString();
// When one document is uploaded, only that document is processed.
const only = String(($ref.start && $ref.start.doc_id) || '').trim();
const run_id = `run-${case_id}-${only ? only + '-' : ''}${started_at.replace(/[-:.TZ]/g, '').slice(0, 14)}`;
// END BIND

const docs = documents.filter((d) => (!case_id || !d.case_id || d.case_id === case_id) && (!only || d.doc_id === only));
const byPatient = Object.fromEntries(patients.map((p) => [p.patient_id, p]));
const work = docs.map((doc) => ({
  doc,
  patient: byPatient[doc.patient_id] || null,
  orders: orders.filter((o) => o.patient_id === doc.patient_id),
  rules: rules.concat(history.filter((h) => h && h.patient_id === doc.patient_id)), // this patient's history only
}));
return { work, case_id, run_id, docs_total: work.length, started_at, as_of: ($ref.start && $ref.start.as_of) || started_at.slice(0, 10), rules_loaded: rules.filter((r) => r.active !== false).length, history_loaded: history.length };
