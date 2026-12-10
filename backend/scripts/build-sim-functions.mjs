// Builds the Sim Function block files in backend/sim-functions/ from backend/lib/frontpage.js.
// Usage: node backend/scripts/build-sim-functions.mjs
// Sim Function files cannot import each other, so each block file is the whole library plus a short entry.
// Edit the library, never the generated files; re-run this script and the tests after any change.
// Each entry reads other blocks through Sim references. The block names assumed here are the ones in
// docs/backend.md; if your workflow names a block differently, change the reference in the entry below.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const lib = readFileSync(root + "lib/frontpage.js", "utf8");
if (lib.includes("$ref") || lib.includes("$env")) throw new Error("the library must not contain Sim reference syntax");

const R = "$ref"; // kept out of the library on purpose
const blocks = {
  "fp-load-case.js": {
    about: "Load case. Runs after the four table queries. Output: run_id, docs (one {doc, patient, orders} per document), rules, rules_loaded, run_row, log.",
    entry: `return FP.loadCase({
  case_id: ${R}.start.case_id,
  documents: ${R}.getdocuments.rows,
  patients: ${R}.getpatients.rows,
  orders: ${R}.getorders.rows,
  rules: ${R}.getrules.rows,
});`,
  },
  "fp-merge-findings.js": {
    about: "Merge findings. Inside the document loop, after Finder and Auditor. Output: items (A1.. in document order, found_by finder/auditor/both), has_followups, log.",
    entry: `const current = ${R}.loop.currentItem;
return FP.mergeFindings({
  doc: current.doc,
  finder: ${R}.finder.items,
  auditor: ${R}.auditor.items,
});`,
  },
  "fp-check-card.js": {
    about: "Check card (attempt 1). After Preparer. Output: final, needs_agent_repair, repairs, repair_prompt, items, checks, card_row (when final), log.",
    entry: `const current = ${R}.loop.currentItem;
const load = ${R}.loadcase.result;
return FP.checkCard({
  attempt: 1,
  doc: current.doc,
  patient: current.patient,
  orders: current.orders,
  rules: load.rules,
  rules_loaded: load.rules_loaded,
  run_id: load.run_id,
  items: ${R}.mergefindings.result.items,
  card: {
    summary: ${R}.preparer.summary,
    email_subject: ${R}.preparer.email_subject,
    email_body: ${R}.preparer.email_body,
    order_draft: ${R}.preparer.order_draft,
    booking: ${R}.preparer.booking,
    rules_applied: ${R}.preparer.rules_applied,
    items: ${R}.preparer.items,
  },
});`,
  },
  "fp-recheck-card.js": {
    about: "Recheck card (attempt 2). Only when Check card says needs_agent_repair; after the repair agent re-did its output using repair_prompt. Output: card_row (always), checks with attempt 2, log.",
    entry: `const current = ${R}.loop.currentItem;
const load = ${R}.loadcase.result;
const fixed = ${R}.repair;
const prep = ${R}.preparer;
const pick = (k) => (fixed && fixed[k] != null && fixed[k] !== "" ? fixed[k] : prep[k]);
return FP.checkCard({
  first: ${R}.checkcard.result,
  doc: current.doc,
  patient: current.patient,
  orders: current.orders,
  rules: load.rules,
  rules_loaded: load.rules_loaded,
  run_id: load.run_id,
  items: (fixed && fixed.items) || ${R}.mergefindings.result.items,
  card: {
    summary: pick("summary"),
    email_subject: pick("email_subject"),
    email_body: pick("email_body"),
    order_draft: pick("order_draft"),
    booking: pick("booking"),
    rules_applied: pick("rules_applied"),
    items: prep.items,
  },
});`,
  },
  "fp-pick-card.js": {
    lib: false,
    about: "Pick card. Before the fp_cards insert: takes the attempt-2 card if the recheck ran, otherwise the attempt-1 card. Output: card_row.",
    entry: `const again = ${R}.recheckcard.result;
const first = ${R}.checkcard.result;
return { card_row: (again && again.card_row) || (first && first.card_row) || null };`,
  },
  "fp-build-run.js": {
    about: "Build run. After the document loop. Output: the fp_runs row (counts computed from the cards, log in time order with a finish entry). Upsert it on run_id.",
    entry: `const load = ${R}.loadcase.result;
return FP.buildRun({
  run_id: load.run_id,
  case_id: load.case_id,
  started_at: load.started_at,
  docs_total: load.docs_total,
  rules_loaded: load.rules_loaded,
  log: load.log,
  results: ${R}.eachdocument.results,
});`,
  },
  "fp-new-rule.js": {
    about: "New rule (learner workflow). After the Learner agent proposes {rule, applies_when} from a doctor's edit or rejection. Output: ok, kind, problems, warnings, rule_row (insert into fp_rules only when ok).",
    entry: `return FP.newRule({
  rules: ${R}.getrules.rows,
  card: ${R}.getcard.rows,
  proposed: { rule: ${R}.learner.rule, applies_when: ${R}.learner.applies_when },
  doctor_feedback: ${R}.start.doctor_feedback,
});`,
  },
};

const out = root + "sim-functions/";
mkdirSync(out, { recursive: true });
for (const [file, b] of Object.entries(blocks)) {
  const head = `// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.\n// ${b.about}\n\n`;
  writeFileSync(out + file, head + (b.lib === false ? "" : lib.trimEnd() + "\n\n") + "// ---------- block entry ----------\n" + b.entry + "\n");
  console.log(`wrote backend/sim-functions/${file}`);
}

// The team's agent workflow (workflows/frontpage-agent) runs the same checks in its own blocks. Its block
// names: Start, Load lessons/reports/orders/patients, Make run, Each report { Finder, Second read,
// Check items, Has follow-ups, Preparer, Build card, Save card }, Load run cards, Finish run, Save run.
// These copies drop comment lines and indentation to stay small; the library above is the readable source.
const slim = (src) => src.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//")).join("\n");
const agentDir = fileURLToPath(new URL("../../workflows/frontpage-agent/functions/", import.meta.url));
const agentBlocks = {
  "check-items.js": {
    about: "Code checks on what the two reads found: quotes word for word (or dropped and recorded), due dates from the interval written in the report (contradictions go to the doctor), patient-scoped order lookup.",
    entry: `const doc = ${R}.loop.currentItem.data
const patients = (${R}.loadpatients.rows || []).map((r) => r.data)
return FP.checkItems({
  doc,
  patient: patients.find((x) => x.patient_id === doc.patient_id) || {},
  orders: ${R}.loadorders.rows || [],
  rules: ${R}.makerun.result.rules || [],
  finder: (${R}.finder && ${R}.finder.items) || [],
  auditor: (${R}.secondread && ${R}.secondread.items) || [],
})`,
  },
  "build-card.js": {
    about: "Checks the prepared card (35-word summary naming the patient, calm email with the clinic phone, lessons that exist and fit the patient, timing only from the report or an applied lesson) and shapes the fp_cards row.",
    entry: `const doc = ${R}.loop.currentItem.data
const run = ${R}.makerun.result
const patients = (${R}.loadpatients.rows || []).map((r) => r.data)
return FP.finishCard({
  doc,
  patient: patients.find((x) => x.patient_id === doc.patient_id) || {},
  orders: ${R}.loadorders.rows || [],
  rules: run.rules || [],
  checked: ${R}.checkitems.result,
  card: ${R}.preparer || {},
  run_id: run.runId,
  case_id: run.caseId,
  card_id: run.runId.replace(/^RUN-/, 'C-') + '-' + doc.doc_id.split('-').pop(),
})`,
  },
  "finish-run.js": {
    about: "Totals the run from the cards it wrote (repairs counted from the checks) and writes one fp_runs row with the step log from every report.",
    entry: `const run = ${R}.makerun.result
const cards = (${R}.loadruncards.rows || []).map((r) => r.data)
let results = []
try {
  results = ${R}.eachreport.results || []
} catch (e) {
  results = []
}
const counts = FP.runCounts(cards.map((c) => Object.assign({}, c, { items: FP.list(c.items), checks: FP.list(c.checks), rules_applied: FP.list(c.rules_applied) })), run.docs, (run.rules || []).length)
const finishedAt = new Date().toISOString()
const seen = new Set()
let steps = FP.collect(results).log.filter((e) => e && e.step && e.at && !seen.has(e.at + e.step + e.detail + (e.doc_id || '')) && seen.add(e.at + e.step + e.detail + (e.doc_id || '')))
if (!steps.length) steps = cards.map((c) => ({ at: c.created_at, step: 'prepare', detail: 'Card ready for ' + c.patient_label + ' (' + FP.list(c.items).length + ' follow-up(s), ' + c.status + ')', doc_id: c.doc_id }))
steps.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
const log = [{ at: run.startedAt, step: 'plan', detail: 'Loaded ' + (run.rules || []).length + ' lessons and ' + run.docs + ' reports for ' + run.caseId + '; plan: read each in full, Finder then Second read, verify in code, check orders' }]
  .concat(steps)
  .concat([{ at: finishedAt, step: 'finish', detail: counts.cards + ' cards from ' + run.docs + ' reports: ' + counts.needs_review + ' for a careful read, ' + counts.already_done + ' already scheduled, ' + counts.repaired + ' fixed in code' }])
return { row: Object.assign({ run_id: run.runId, case_id: run.caseId, status: 'completed', started_at: run.startedAt, finished_at: finishedAt }, counts, { log }) }`,
  },
};
for (const [file, b] of Object.entries(agentBlocks)) {
  const head = `// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.\n// ${b.about}\n`;
  writeFileSync(agentDir + file, head + slim(lib) + "\n" + b.entry + "\n");
  console.log(`wrote workflows/frontpage-agent/functions/${file}`);
}

// The dashboard's server routes use the same library (rule guard), as an ES module.
const dash = fileURLToPath(new URL("../../dashboard/src/lib/backend/", import.meta.url));
mkdirSync(dash, { recursive: true });
const esm = lib.replace(/\nif \(typeof module !== "undefined" && module\.exports\) module\.exports = FP;\s*$/, "\n");
if (esm === lib) throw new Error("could not find the CommonJS export line in the library");
writeFileSync(dash + "frontpage.js", "/* eslint-disable */\n// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.\n" + esm.trimEnd() + "\n\nexport default FP;\n");
console.log("wrote dashboard/src/lib/backend/frontpage.js");
