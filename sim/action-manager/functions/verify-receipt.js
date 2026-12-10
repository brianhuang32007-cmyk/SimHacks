// BIND
const pickedRaw = $ref.authorizeandpickslot;
const picked = (pickedRaw && pickedRaw.result) || pickedRaw || {};
const rows = (($ref.readback && $ref.readback.rows) || []).map((r) => r.data || r);
// END BIND

const want = picked.appointment || {};
const got = rows.find((r) => r.action_key === want.action_key);
const verified = !!got && got.card_id === want.card_id && got.slot_id === want.slot_id && got.date === want.date;
return { verified, appointment_id: got ? got.appointment_id : null };
