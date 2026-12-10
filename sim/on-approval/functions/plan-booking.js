// BIND
const upd = $ref.cardupdated || {};
const loaded = (($ref.loadcard && $ref.loadcard.rows) || [])[0];
const rawRow = upd.row || loaded || null;
const startCardId = $ref.start && $ref.start.card_id;
// END BIND

const row = (rawRow && rawRow.data) || rawRow || {};
const status = String(row.status || '').toLowerCase();
if (status !== 'approved' && status !== 'edited') {
  return { go: false, reason: 'card status is "' + (row.status || 'missing') + '", not approved or edited' };
}
let items = row.items;
if (typeof items === 'string') {
  try { items = JSON.parse(items); } catch (e) { items = []; }
}
if (!Array.isArray(items)) items = [];
const deptFor = { imaging: 'Radiology', lab: 'Laboratory' };
const item = items.find((i) => i && i.already_done === false && deptFor[i.action_type] && i.due_from);
if (!item) return { go: false, reason: 'no open imaging or lab item with a date' };
return {
  go: true,
  card_id: row.card_id || startCardId || null,
  department: deptFor[item.action_type],
  earliest_date: item.due_from,
  approved_by: 'doctor (dashboard approval)',
  planned_step: 'Email the patient to arrange: ' + (item.action || item.action_type) + ' at ' + deptFor[item.action_type],
  patient_id: row.patient_id || null,
  doc_id: row.doc_id || null,
  summary: row.summary || '',
  status: row.status || '',
  now: new Date().toISOString(),
};
