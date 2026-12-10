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

// The dashboard's server routes use the same library (rule guard), as an ES module.
const dash = fileURLToPath(new URL("../../dashboard/src/lib/backend/", import.meta.url));
mkdirSync(dash, { recursive: true });
const esm = lib.replace(/\nif \(typeof module !== "undefined" && module\.exports\) module\.exports = FP;\s*$/, "\n");
if (esm === lib) throw new Error("could not find the CommonJS export line in the library");
writeFileSync(dash + "frontpage.js", "/* eslint-disable */\n// GENERATED from backend/lib/frontpage.js by backend/scripts/build-sim-functions.mjs. Do not edit here.\n" + esm.trimEnd() + "\n\nexport default FP;\n");
console.log("wrote dashboard/src/lib/backend/frontpage.js");
