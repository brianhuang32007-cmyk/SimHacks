// BIND
const cardRow = (($ref.loadcard && $ref.loadcard.rows) || [])[0];
const card = (cardRow && cardRow.data) || null;
const slots = (($ref.loadslots && $ref.loadslots.rows) || []).map((r) => r.data || r);
const existing = (($ref.loadappointments && $ref.loadappointments.rows) || []).map((r) => r.data || r);
const approved_by = $ref.start.approved_by;
const department = $ref.start.department;
const earliest = $ref.start.earliest_date;
const card_id = $ref.start.card_id;
const now = new Date().toISOString();
// END BIND

const refuse = (reason) => ({ ok: false, already: false, reason, slot: null, attempts: [], appointment: null });
if (!card) return refuse('card not found');
if (card.status !== 'approved' && card.status !== 'edited') return refuse('card is not approved (status: ' + card.status + ')');
if (!approved_by || !String(approved_by).trim()) return refuse('approved_by is empty');
if (!department) return refuse('department is empty');

const action_key = card_id + ':' + department;
const found = existing.find((a) => a.action_key === action_key);
if (found) {
  return { ok: true, already: true, reason: 'already booked', slot: { slot_id: found.slot_id, date: found.date }, attempts: [], appointment: found };
}

const from = earliest || '';
const candidates = slots
  .filter((s) => s.department === department && String(s.date) >= from)
  .sort((a, b) => String(a.date).localeCompare(String(b.date)));
const heldByOthers = new Set(existing.map((a) => a.slot_id)); // slots any card already booked
const attempts = [];
let chosen = null;
for (const s of candidates) {
  if (attempts.length >= 3) break;
  if (s.status === 'open' && !heldByOthers.has(s.slot_id)) {
    attempts.push({ slot_id: s.slot_id, date: s.date, result: 'booked' });
    chosen = s;
    break;
  }
  attempts.push({ slot_id: s.slot_id, date: s.date, result: 'slot conflict' });
}
if (!chosen) {
  return { ok: false, already: false, reason: 'no open slot within 3 attempts', slot: null, attempts, appointment: null };
}
const appointment = {
  appointment_id: 'A-' + card_id + '-' + department,
  card_id,
  patient_id: card.patient_id || '',
  slot_id: chosen.slot_id,
  date: chosen.date,
  department,
  action_key,
  status: 'booked',
  attempts: attempts.length,
  created_at: now,
};
return { ok: true, already: false, reason: 'booked', slot: { slot_id: chosen.slot_id, date: chosen.date }, attempts, appointment };
