// BIND (provisional names; rename when wiring)
const documents = $ref.loadcase.documents || [];
const patients = $ref.loadcase.patients || [];
const orders = $ref.loadcase.orders || [];
const rules = $ref.loadcase.rules || [];
const case_id = $ref.start.case_id;
const run_id = $ref.start.run_id;
// END BIND

const docs = documents.filter((d) => !case_id || !d.case_id || d.case_id === case_id);
const byPatient = Object.fromEntries(patients.map((p) => [p.patient_id, p]));
const work = docs.map((doc) => ({
  doc,
  patient: byPatient[doc.patient_id] || null,
  orders: orders.filter((o) => o.patient_id === doc.patient_id),
  rules,
}));
return { work, case_id, run_id, docs_total: work.length };
