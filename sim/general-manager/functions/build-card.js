// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const item = $ref.parallel.currentItem;
const doc = item.doc;
const patient = item.patient;
const rules = item.rules || [];
const checked = U($ref.applyreviews) || U($ref.mergechecks) || {};
const w = $ref.writer || {};
const writer = { summary: w.summary, order_draft: w.order_draft, email_subject: w.email_subject, email_body: w.email_body, booking: w.booking };
const ctx = U($ref.retrievecontext) || {};
const rules_applied = (Array.isArray(w.lessons_applied) ? w.lessons_applied : []).filter((x) => x && x.rule_id).map((x) => ({ rule_id: String(x.rule_id), effect: String(x.effect || 'applied') }));
const run_id = (U($ref.splitcase) || {}).run_id;
const attempt = Number(checked.attempt || 1);
const now = new Date().toISOString();
// END BIND

const URG = { routine: 0, soon: 1, urgent: 2 };
const items = checked.items || [];
const counters = checked.counters || {};
const rejected = counters.quotes_rejected || 0;

if (!items.length && !rejected) return { card: null, card_ok: true, repair_requests: [], counters, repaired: false, doc_id: doc.doc_id };

const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const checks = [...(checked.checks || [])];
const repair_requests = [];

const n = words(writer.summary);
const sumOk = n > 0 && n <= 35;
checks.push({ name: 'summary_length', pass: sumOk, detail: sumOk ? `${n} words (limit 35)` : `${n} words (limit 35)`, attempt });
if (!sumOk) repair_requests.push({ source: 'writer', quote: writer.summary || '', error: `Summary is ${n} words; rewrite it in 35 words or fewer.` });

const body = `${writer.email_subject || ''}\n${writer.email_body || ''}`;
const ALARM = /cancer|carcinoma|malignan|tumou?r|metasta|lymphoma|terminal|fatal|life-threatening|\bmass\b/i;
const alarm = body.match(ALARM);
const hasPhone = /\(\d{3}\) \d{3}-\d{4}/.test(body);
const mailOk = !alarm && hasPhone && body.trim().length > 1;
checks.push({
  name: 'email_safe_wording', pass: mailOk, attempt,
  detail: mailOk ? 'Plain wording, no alarming terms, clinic phone included' : alarm ? `Email uses alarming term "${alarm[0]}"` : 'Email is empty or has no clinic phone number',
});
if (!mailOk) repair_requests.push({ source: 'writer', quote: alarm ? alarm[0] : '', error: alarm ? `Remove the term "${alarm[0]}"; use calm, plain wording.` : 'Write the patient email and include the clinic phone number.' });

if (rules_applied.length) {
  const known = new Set(rules.filter((r) => r.active !== false).map((r) => r.rule_id));
  const missing = [...new Set(rules_applied.map((r) => r.rule_id))].filter((id) => !known.has(id));
  checks.push({
    name: 'rule_ids_exist', pass: missing.length === 0, attempt,
    detail: missing.length ? `Unknown or inactive rule ids: ${missing.join(', ')}` : `${[...new Set(rules_applied.map((r) => r.rule_id))].join(', ')} found and active`,
  });
  if (missing.length) repair_requests.push({ source: 'rules', quote: missing.join(', '), error: 'Remove rule ids that are not in the loaded active rules.' });
}

const changed = checked.timing_changes || [];
if (changed.length || rules_applied.length) {
  const ok = !changed.length || rules_applied.length > 0;
  checks.push({
    name: 'timing_change_has_rule', pass: ok, attempt,
    detail: changed.length ? (ok ? `Timing for ${changed.join(', ')} differs from the report; set by ${[...new Set(rules_applied.map((r) => r.rule_id))].join(', ')}` : `Timing for ${changed.join(', ')} differs from the report but no rule is cited`) : 'Timing unchanged from the report; no rule needed',
  });
  if (!ok) repair_requests.push({ source: 'writer', quote: changed.join(', '), error: 'A due date differs from the report; cite the rule that changed it or use the report timing.' });
}

const failing = checks.filter((c) => c.attempt === attempt && !c.pass);
const allDone = items.length > 0 && items.every((x) => x.already_done);
let status = 'waiting';
if (allDone) status = 'already_done';
if (failing.length || (!items.some((x) => x.verified) && rejected > 0)) status = 'needs_review';

// The Arbitrator or the Investigator left a question open: a person must read this card.
if ((checked.flagged || 0) > 0 && status === 'waiting') status = 'needs_review';

const urgency = items.reduce((u, x) => (URG[x.urgency] > URG[u] ? x.urgency : u), 'routine');
const card = {
  card_id: `C-${run_id}-${doc.doc_id}`,
  run_id,
  case_id: doc.case_id,
  doc_id: doc.doc_id,
  patient_id: doc.patient_id,
  patient_label: patient ? `${patient.name}, ${patient.age}` : doc.patient_id,
  urgency,
  summary: writer.summary || '',
  items,
  order_draft: writer.order_draft || '',
  email_subject: writer.email_subject || '',
  email_body: writer.email_body || '',
  booking: writer.booking || '',
  checks,
  rules_applied,
  status,
  doctor_note: '',
  created_at: now,
  labels: [],
};
return { card, card_ok: failing.length === 0, repair_requests, counters, repaired: !!checked.repaired, doc_id: doc.doc_id };
