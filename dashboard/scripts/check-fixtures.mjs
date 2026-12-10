// Checks the sample data in src/data/fixtures.ts. Usage: node scripts/check-fixtures.mjs
// Exits 1 with a list of problems, 0 with a summary when everything holds.
// package.json has no "type"; Node warns while it re-parses the .ts file as ESM. The warning is noise here.
process.removeAllListeners("warning");
const { cases, patients, documents, orders, rules, cards, runs } = await import("../src/data/fixtures.ts");

const problems = [];
const bad = (msg) => problems.push(msg);

// Same splitting as src/lib/data.ts splitSections.
function sections(text) {
  const marks = [{ name: "HEADER", start: 0 }];
  for (const m of text.matchAll(/^([A-Z][A-Z /&-]{2,}):/gm)) marks.push({ name: m[1].trim(), start: m.index });
  return marks.map((mk, i) => ({ ...mk, end: i + 1 < marks.length ? marks[i + 1].start : text.length }));
}
const SUMMARY = new Set(["IMPRESSION", "INTERPRETATION", "DIAGNOSIS", "DISCHARGE PLAN", "RECOMMENDATIONS", "PLAN"]);
const HEADINGS = new Set([
  "CLINICAL HISTORY", "TECHNIQUE", "COMPARISON", "FINDINGS", "IMPRESSION", "ADDENDUM", "RESULTS",
  "INTERPRETATION", "HOSPITAL COURSE", "PENDING AT DISCHARGE", "DISCHARGE PLAN", "ASSESSMENT", "PLAN",
  "RECOMMENDATIONS", "DIAGNOSIS", "MICROSCOPIC DESCRIPTION", "COMMENT",
]);

// Calendar months, clamped to the last day of the target month.
function addInterval(date, n, unit) {
  const [y, m, d] = date.split("-").map(Number);
  if (unit.startsWith("day") || unit.startsWith("week")) {
    const t = new Date(Date.UTC(y, m - 1, d + n * (unit.startsWith("week") ? 7 : 1)));
    return t.toISOString().slice(0, 10);
  }
  const total = m - 1 + n * (unit.startsWith("year") ? 12 : 1);
  const ty = y + Math.floor(total / 12);
  const tm = total % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ty, tm, Math.min(d, last))).toISOString().slice(0, 10);
}

function unique(list, key, label) {
  const seen = new Set();
  for (const x of list) {
    if (seen.has(x[key])) bad(`duplicate ${label} id ${x[key]}`);
    seen.add(x[key]);
  }
  return new Map(list.map((x) => [x[key], x]));
}

const caseById = unique(cases, "case_id", "case");
const patientById = unique(patients, "patient_id", "patient");
const docById = unique(documents, "doc_id", "document");
const orderById = unique(orders, "order_id", "order");
const ruleById = unique(rules, "rule_id", "rule");
const cardById = unique(cards, "card_id", "card");
const runById = unique(runs, "run_id", "run");
unique(cards, "doc_id", "card doc");

for (const r of rules) if (!cardById.has(r.learned_from)) bad(`${r.rule_id} learned_from ${r.learned_from} is not a card`);
for (const o of orders) if (!patientById.has(o.patient_id)) bad(`${o.order_id} patient ${o.patient_id} missing`);

for (const d of documents) {
  if (!caseById.has(d.case_id)) bad(`${d.doc_id} case ${d.case_id} missing`);
  const p = patientById.get(d.patient_id);
  if (!p) bad(`${d.doc_id} patient ${d.patient_id} missing`);
  else if (!d.text.includes(`${p.name} (${p.patient_id})   Age: ${p.age}`)) bad(`${d.doc_id} header does not match patient`);
  if (d.case_id !== "case-J" && (d.text.length < 900 || d.text.length > 2500)) bad(`${d.doc_id} length ${d.text.length} outside 900-2500`);
  for (const s of sections(d.text)) if (s.name !== "HEADER" && !HEADINGS.has(s.name)) bad(`${d.doc_id} unknown heading ${s.name}`);
}

const words = (s) => s.trim().split(/\s+/).length;
const DUE = /^(A\d+): (\d{4}-\d{2}-\d{2}) \+ (\d+)(?: to (\d+))? (days?|weeks?|months?|years?) = (\d{4}-\d{2}-\d{2})(?: to (\d{4}-\d{2}-\d{2}))?$/;

for (const c of cards) {
  const d = docById.get(c.doc_id);
  const p = patientById.get(c.patient_id);
  const run = runById.get(c.run_id);
  if (!d) bad(`${c.card_id} doc ${c.doc_id} missing`);
  if (!p) bad(`${c.card_id} patient ${c.patient_id} missing`);
  if (!run) bad(`${c.card_id} run ${c.run_id} missing`);
  if (!d || !p || !run) continue;
  if (d.patient_id !== c.patient_id) bad(`${c.card_id} patient differs from its document`);
  if (c.case_id !== d.case_id || c.case_id !== run.case_id) bad(`${c.card_id} case differs from its document or run`);
  if (c.patient_label !== `${p.name}, ${p.age}`) bad(`${c.card_id} patient_label "${c.patient_label}"`);
  if (words(c.summary) > 35) bad(`${c.card_id} summary has ${words(c.summary)} words`);
  if (!c.summary.includes(p.name)) bad(`${c.card_id} summary does not name the patient`);
  if (!c.email_body.includes("(555) 010-0142")) bad(`${c.card_id} email lacks the clinic phone`);
  if (/\b(cancer|malignan\w*|tumou?r|carcinoma)\b/i.test(c.email_body)) bad(`${c.card_id} email uses alarming wording`);
  if (!c.created_at || c.created_at < run.started_at || c.created_at > run.finished_at) bad(`${c.card_id} created_at outside its run`);
  for (const ra of c.rules_applied) if (!ruleById.has(ra.rule_id)) bad(`${c.card_id} rules_applied ${ra.rule_id} does not exist`);
  if (c.case_id === "case-A" && c.rules_applied.length) bad(`${c.card_id} case A card applies rules`);
  const ids = new Set();
  const secs = sections(d.text);
  for (const it of c.items) {
    if (ids.has(it.id)) bad(`${c.card_id} duplicate item ${it.id}`);
    ids.add(it.id);
    const at = d.text.indexOf(it.quote);
    if (at < 0) {
      bad(`${c.card_id} ${it.id} quote not word for word in ${d.doc_id}`);
      continue;
    }
    const sec = secs.find((s) => at >= s.start && at < s.end);
    if (at + it.quote.length > sec.end) bad(`${c.card_id} ${it.id} quote spans two sections`);
    if (sec.name !== it.section) bad(`${c.card_id} ${it.id} section ${it.section}, quote is in ${sec.name}`);
    if (it.in_impression !== SUMMARY.has(sec.name)) bad(`${c.card_id} ${it.id} in_impression ${it.in_impression} but quote is in ${sec.name}`);
    if (it.existing_order_id) {
      const o = orderById.get(it.existing_order_id);
      if (!o) bad(`${c.card_id} ${it.id} order ${it.existing_order_id} missing`);
      else if (o.patient_id !== c.patient_id) bad(`${c.card_id} ${it.id} order belongs to another patient`);
      if (!it.already_done) bad(`${c.card_id} ${it.id} has an existing order but already_done is false`);
    }
    // due dates: use the last passing due_date_math check for this item
    const dueChecks = c.checks.filter((k) => k.name === "due_date_math" && k.detail.startsWith(`${it.id}:`));
    const passing = dueChecks.filter((k) => k.pass).sort((x, y) => y.attempt - x.attempt)[0];
    if (it.due_from === null || it.due_to === null) {
      if (it.due_from !== it.due_to) bad(`${c.card_id} ${it.id} has only one due date`);
      if (passing || !dueChecks.length) bad(`${c.card_id} ${it.id} has no due dates but no failed due_date_math check`);
      continue;
    }
    const m = passing?.detail.match(DUE);
    if (!m) {
      bad(`${c.card_id} ${it.id} has no parsable passing due_date_math check`);
      continue;
    }
    const [, , base, from, to, unit, r1, r2] = m;
    if (base !== d.doc_date) bad(`${c.card_id} ${it.id} due math starts at ${base}, doc_date is ${d.doc_date}`);
    const n1 = Number(from);
    const n2 = to === undefined ? n1 : Number(to);
    const wantFrom = n1 === 0 ? d.doc_date : addInterval(d.doc_date, n1, unit);
    const wantTo = addInterval(d.doc_date, n2, unit);
    if (it.due_from !== wantFrom || it.due_to !== wantTo) bad(`${c.card_id} ${it.id} due ${it.due_from}..${it.due_to}, expected ${wantFrom}..${wantTo}`);
    if (r1 !== it.due_from || (r2 ?? r1) !== it.due_to) bad(`${c.card_id} ${it.id} check detail disagrees with due dates`);
  }
  const allDone = c.items.every((x) => x.already_done);
  if ((c.status === "already_done") !== allDone) bad(`${c.card_id} status ${c.status} but items already_done=${allDone}`);
  if (c.status === "needs_review" && !c.checks.some((k) => k.attempt === 2 && !k.pass)) bad(`${c.card_id} needs_review without a check that failed twice`);
}

for (const r of runs) {
  const rc = cards.filter((c) => c.run_id === r.run_id);
  const items = rc.flatMap((c) => c.items);
  const want = {
    docs_total: documents.filter((d) => d.case_id === r.case_id).length,
    cards: rc.length,
    items_found: items.length,
    caught_by_auditor: items.filter((x) => x.found_by === "auditor").length,
    quotes_rejected: rc.flatMap((c) => c.checks).filter((k) => k.name === "quote_in_document" && !k.pass).length,
    repaired: rc.filter((c) => c.checks.some((k) => k.attempt === 1 && !k.pass) && c.checks.filter((k) => k.attempt === 2).every((k) => k.pass)).length,
    already_done: rc.filter((c) => c.status === "already_done").length,
    needs_review: rc.filter((c) => c.status === "needs_review").length,
    rules_loaded: r.case_id === "case-B" ? rules.filter((x) => x.active).length : 0,
    rules_applied: rc.reduce((s, c) => s + c.rules_applied.length, 0),
  };
  for (const [k, v] of Object.entries(want)) if (r[k] !== v) bad(`${r.run_id} ${k} is ${r[k]}, cards say ${v}`);
  if (r.log.length < 60 || r.log.length > 90) bad(`${r.run_id} log has ${r.log.length} entries (want 60-90)`);
  for (let i = 0; i < r.log.length; i++) {
    const e = r.log[i];
    if (i && e.at < r.log[i - 1].at) bad(`${r.run_id} log entry ${i} goes back in time`);
    if (e.at < r.started_at || e.at > r.finished_at) bad(`${r.run_id} log entry ${i} outside the run`);
    if (e.doc_id && docById.get(e.doc_id)?.case_id !== r.case_id) bad(`${r.run_id} log entry ${i} doc ${e.doc_id} not in ${r.case_id}`);
  }
  for (const step of ["plan", "read", "find", "audit", "verify", "repair", "prepare", "finish"]) {
    if (!r.log.some((e) => e.step === step)) bad(`${r.run_id} log has no ${step} step`);
  }
  r._summary = `${r.run_id}: ${want.docs_total} docs, ${want.cards} cards, ${want.items_found} items (${want.caught_by_auditor} by auditor), ${want.repaired} repaired, ${want.already_done} already done, ${want.needs_review} needs review, ${want.rules_applied} rules applied, ${r.log.length} log entries, ${Math.round((Date.parse(r.finished_at) - Date.parse(r.started_at)) / 60000)} min`;
}

const smokers = patients.filter((p) => p.smoker).length;
if (problems.length) {
  console.error(`check-fixtures: ${problems.length} problem(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`check-fixtures: OK`);
console.log(`  ${patients.length} patients (${smokers} current smokers), ${documents.length} documents, ${orders.length} orders, ${rules.length} rules, ${cards.length} cards`);
for (const r of runs) console.log(`  ${r._summary}`);
