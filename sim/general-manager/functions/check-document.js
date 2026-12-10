// BIND
const U = (x) => (x && typeof x === 'object' && x.result && typeof x.result === 'object' ? x.result : x);
const rowsOf = (x) => (((x && x.rows) || []).map((r) => (r && r.data) || r));
const item = $ref.parallel.currentItem;
const doc = item.doc;
const patient = item.patient;
const orders = item.orders || [];
const rules = item.rules || [];

const finder = { items: ($ref.finder && $ref.finder.items) || [] };
const auditor = { items: ($ref.auditor && $ref.auditor.items) || [] };
const attempt = 1;
// END BIND

const SUMMARY_SECTIONS = new Set(['IMPRESSION', 'INTERPRETATION', 'DIAGNOSIS', 'DISCHARGE PLAN', 'RECOMMENDATIONS', 'PLAN']);
const SUMMARY_NAME = { imaging: 'IMPRESSION', lab: 'INTERPRETATION', pathology: 'DIAGNOSIS', discharge: 'DISCHARGE PLAN', specialist_letter: 'RECOMMENDATIONS', ed_note: 'IMPRESSION' };
const URG = { routine: 0, soon: 1, urgent: 2 };

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
function addInterval(date, n, unit) { // calendar months clamped to month end (same as build-fixtures.mjs)
  const [y, m, d] = date.split('-').map(Number);
  if (unit.startsWith('day') || unit.startsWith('week')) {
    return ymd(new Date(Date.UTC(y, m - 1, d + n * (unit.startsWith('week') ? 7 : 1))));
  }
  const total = m - 1 + n * (unit.startsWith('year') ? 12 : 1);
  const ty = y + Math.floor(total / 12);
  const tm = total % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(ty, tm, Math.min(d, last))));
}
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function sectionsOf(text) {
  const marks = [{ name: 'HEADER', start: 0 }];
  for (const m of text.matchAll(/^([A-Z][A-Z /&-]{2,}):/gm)) marks.push({ name: m[1].trim(), start: m.index });
  return marks.map((mk, i) => ({ ...mk, end: i + 1 < marks.length ? marks[i + 1].start : text.length }));
}

// Find quote in text after collapsing whitespace runs. Returns {start,end} in original text or null.
function locate(text, quote) {
  const q = String(quote || '').replace(/\s+/g, ' ').trim();
  if (!q) return null;
  let norm = '';
  const map = [];
  let prevSpace = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) { if (prevSpace) continue; norm += ' '; map.push(i); prevSpace = true; }
    else { norm += ch; map.push(i); prevSpace = false; }
  }
  const at = norm.indexOf(q);
  if (at < 0) return null;
  return { start: map[at], end: map[at + q.length - 1] + 1 };
}

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
// Returns {ok, a, b, unit, within} | {ok:false, reason}
function parseTiming(t) {
  if (!t || !String(t).trim()) return { ok: false, reason: 'no timing stated' };
  const s = String(t).toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g, (w) => NUM[w]);
  const re = /(\d+)\s*(?:(?:-|–|to)\s*(\d+)\s*)?(day|week|month|year)s?\b/g;
  const found = [...s.matchAll(re)].map((m) => ({ a: +m[1], b: m[2] ? +m[2] : +m[1], unit: m[3] }));
  if (!found.length) return { ok: false, reason: `no interval found in "${t}"` };
  const uniq = new Set(found.map((f) => `${f.a}-${f.b}-${f.unit}`));
  if (uniq.size > 1) return { ok: false, reason: `timing text gives more than one interval ("${t}")` };
  return { ok: true, ...found[0], within: /\bwithin\b/.test(s) };
}

const bookedDate = (o) => (String(o.description).match(/booked for (\d{4}-\d{2}-\d{2})/) || [])[1] || null;
const hasScheduledRule = (rules || []).some((r) => r.active !== false && /already scheduled|scheduled inside the due window/i.test(`${r.rule || ''} ${r.applies_when || ''}`));

function matchOrder(item, due_from, due_to) {
  if (!due_from) return { order: null, why: 'cannot match without a single due window' };
  const tol = 2; // days of slack either side of the window
  for (const o of orders) {
    if (o.order_type !== item.action_type || o.status !== 'scheduled') continue;
    const booked = bookedDate(o);
    const after = o.ordered_date >= doc.doc_date;
    if (!after && !hasScheduledRule) { continue; }
    if (booked) {
      if (dayDiff(due_from, booked) < -tol || dayDiff(booked, due_to) < -tol) continue;
    } else if (!after) continue;
    return { order: o, why: after ? 'done' : 'rule3' };
  }
  const early = orders.find((o) => o.order_type === item.action_type && o.status === 'scheduled' && o.ordered_date < doc.doc_date);
  return { order: null, early };
}

const text = doc.text || '';
const secs = sectionsOf(text);
const checks = [];
const repair_requests = [];
let quotes_rejected = 0;

// 1) locate every quote, merge by overlap
const cands = [];
for (const [source, list] of [['finder', finder.items || []], ['auditor', auditor.items || []]]) {
  for (const it of list) {
    const pos = locate(text, it.quote);
    if (!pos) {
      quotes_rejected++;
      const q = String(it.quote || '').slice(0, 80);
      checks.push({ name: 'quote_in_document', pass: false, detail: `${source} quote not found word for word: "${q}"`, attempt });
      repair_requests.push({ source, quote: it.quote || '', error: 'Quote is not in the document word for word. Copy it exactly from the document text.' });
      continue;
    }
    cands.push({ source, it, pos });
  }
}
cands.sort((x, y) => x.pos.start - y.pos.start);
const merged = [];
for (const c of cands) {
  const hit = merged.find((m) => c.pos.start < m.pos.end && m.pos.start < c.pos.end);
  if (hit) {
    hit.sources.add(c.source);
    if (c.source === 'finder' && !hit.fromFinder) { hit.it = c.it; hit.fromFinder = true; }
    hit.pos = { start: Math.min(hit.pos.start, c.pos.start), end: Math.max(hit.pos.end, c.pos.end) };
    if (c.it.quote && c.it.quote.length > hit.longest.length) hit.longest = c.it.quote;
  } else merged.push({ pos: { ...c.pos }, sources: new Set([c.source]), it: c.it, fromFinder: c.source === 'finder', longest: c.it.quote || '' });
}
merged.sort((x, y) => x.pos.start - y.pos.start);

const summaryName = SUMMARY_NAME[doc.doc_type] || 'IMPRESSION';
const items = [];
const timing_changes = [];
merged.forEach((m, idx) => {
  const id = `A${idx + 1}`;
  const sec = secs.find((s) => m.pos.start >= s.start && m.pos.start < s.end);
  const in_impression = SUMMARY_SECTIONS.has(sec.name);
  const quote = text.slice(m.pos.start, m.pos.end);
  checks.push({ name: 'quote_in_document', pass: true, detail: `${id} quote found word for word in ${sec.name}`, attempt });

  const tp = parseTiming(m.it.timing_text);
  let due_from = null, due_to = null, urgency = 'routine';
  let span = null;
  if (tp.ok) {
    due_from = tp.a === 0 || tp.within ? doc.doc_date : addInterval(doc.doc_date, tp.a, tp.unit);
    due_to = addInterval(doc.doc_date, tp.b, tp.unit);
    const rng = tp.a === tp.b ? `${tp.a} ${tp.unit}` : `${tp.a} to ${tp.b} ${tp.unit}`;
    const res = due_from === due_to ? due_from : `${due_from} to ${due_to}`;
    checks.push({ name: 'due_date_math', pass: true, detail: `${id}: ${doc.doc_date} + ${rng} = ${res}`, attempt });
    span = dayDiff(doc.doc_date, due_to);
  } else {
    checks.push({ name: 'due_date_math', pass: false, detail: `${id}: ${tp.reason}`, attempt });
  }
  if (m.it.report_timing_text && m.it.timing_text && m.it.report_timing_text !== m.it.timing_text) timing_changes.push(id);

  // urgency (code): very short window = urgent; suspected malignancy within 3 weeks = urgent;
  // "within" on a biopsy/referral/imaging up to 45 days = soon; everything else routine.
  if (span !== null) {
    const worry = /carcinoma|malignan|cancer|suspicious for/i.test(quote);
    if (span <= 7 || (worry && span <= 21)) urgency = 'urgent';
    else if (tp.within && span <= 45 && ['biopsy', 'referral', 'imaging'].includes(m.it.action_type)) urgency = 'soon';
  }

  const { order, early } = matchOrder(m.it, due_from, due_to);
  const already_done = Boolean(order);
  let lookup;
  if (!due_from) lookup = `${id}: no single due window; cannot match an existing order`;
  else if (order) lookup = `${id}: found ${order.order_id} (${order.description}, ordered ${order.ordered_date}); marked already ordered`;
  else if (early) lookup = `${id}: found ${early.order_id} ordered ${early.ordered_date}, before the report date; not counted as a match`;
  else lookup = `${id}: no ${m.it.action_type} order for ${doc.patient_id} on or after ${doc.doc_date}`;
  checks.push({ name: 'existing_order_lookup', pass: true, detail: lookup, attempt });

  const found_by = m.sources.size === 2 ? 'both' : [...m.sources][0];
  const notes = [
    `Quote found word for word in ${sec.name}.`,
    in_impression ? `Stated in ${sec.name}.` : `Not in ${summaryName}.`,
    tp.ok ? '' : `No due date: ${tp.reason}.`,
    order ? `Matches ${order.order_id} (${order.description}).` : early ? `${early.order_id} exists but was ordered before the report and was not matched.` : 'No matching order.',
  ].filter(Boolean).join(' ');
  items.push({
    id, quote, section: sec.name, in_impression, action_type: m.it.action_type, action: m.it.action,
    due_from, due_to, urgency, already_done, existing_order_id: order ? order.order_id : null,
    found_by, verified: tp.ok, notes,
  });
});

const counters = {
  items_found: items.length,
  caught_by_auditor: items.filter((x) => x.found_by === 'auditor').length,
  quotes_rejected,
  already_done: items.filter((x) => x.already_done).length,
  needs_review: items.filter((x) => !x.verified).length,
};
return { items, checks, repair_requests, counters, timing_changes, attempt, needs_repair: repair_requests.length > 0, doc_id: doc.doc_id };
