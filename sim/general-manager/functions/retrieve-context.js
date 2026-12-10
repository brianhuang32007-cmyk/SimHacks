// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const item = $ref.parallel.currentItem;
const doc = item.doc;
const patient = item.patient;
const memory = item.rules || [];
// END BIND

const STOP = new Set(['with', 'that', 'this', 'from', 'when', 'have', 'there', 'their', 'than', 'into', 'than', 'which', 'were', 'will', 'does', 'goes', 'also', 'after', 'before', 'patient', 'report']);
const toks = (s) => new Set(String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !STOP.has(w)));
const docToks = toks(`${doc.title} ${doc.ordered_for} ${doc.doc_type.replace(/_/g, ' ')} ${doc.text}`);
if (patient && patient.smoker) { docToks.add('smoker'); docToks.add('smokers'); docToks.add('smoking'); }
const pid = doc.patient_id || (patient && patient.patient_id);

const active = memory.filter((r) => r.active !== false);
const rules = active.filter((r) => r.rule);
const history = active.filter((r) => !r.rule && r.note && r.patient_id === pid); // this patient only

const scored = rules.map((r) => {
  const hay = `${r.applies_when || ''} ${r.rule || ''} ${r.title || ''}`;
  const t = toks(hay);
  let score = 0;
  const typeWords = doc.doc_type.split('_');
  if (typeWords.some((w) => new RegExp(`\\b${w}`, 'i').test(hay))) score += 3;
  for (const w of t) if (docToks.has(w)) score += 1;
  return { r, score };
}).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 8);

const lines = scored.map(({ r }) => `${r.rule_id}: ${r.rule} (applies when: ${r.applies_when || 'always'})`);
for (const h of history) lines.push(`History for ${pid}: ${h.note}${h.source ? ` (source: ${h.source})` : ''}`);
return { context_text: lines.join('\n'), rule_ids: scored.map(({ r }) => r.rule_id) };
