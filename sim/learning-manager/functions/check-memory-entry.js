// BIND
const entry = $ref.lessonwriter || {};
const cardRow = (($ref.loadcard && $ref.loadcard.rows) || [])[0];
const card = (cardRow && cardRow.data) || { card_id: $ref.start.card_id };
const doctor_feedback = String(($ref.start && ($ref.start.doctor_words || $ref.start.doctor_feedback)) || '').trim();
const existing = (($ref.loadmemory && $ref.loadmemory.rows) || []).map((r) => r.data || r);
const now = new Date().toISOString();
// END BIND

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const lesson = String(entry.lesson || '').trim();
const applies = String(entry.applies_when || '').trim();
const reject = (reason) => ({ ok: false, reason, row: null });

if (!lesson) return reject('lesson is empty');
if (!applies) return reject('applies_when is empty');
if (entry.kind !== 'example') return reject(`kind must be "example", got "${entry.kind}"`);

const rules = existing.filter((r) => r.rule);
const a = new Set(norm(lesson).split(' '));
for (const r of rules) {
  const b = new Set(norm(r.rule).split(' '));
  const inter = [...a].filter((w) => b.has(w)).length;
  const jac = inter / (a.size + b.size - inter || 1);
  if (norm(r.rule) === norm(lesson) || jac >= 0.8) return reject(`duplicates ${r.rule_id}`);
}
const maxN = rules.reduce((m, r) => Math.max(m, Number((String(r.rule_id).match(/R-(\d+)/) || [])[1] || 0)), 0);
const row = {
  rule_id: `R-${String(maxN + 1).padStart(3, '0')}`,
  rule: lesson,
  applies_when: applies,
  learned_from: card.card_id || '',
  doctor_feedback,
  active: true,
  created_at: now,
};
return { ok: true, reason: 'ok', row };
