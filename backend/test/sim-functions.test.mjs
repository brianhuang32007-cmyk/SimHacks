// Runs the generated Sim Function block files (backend/sim-functions/*.js) the way Sim runs them: as a function
// body with Sim references supplied. Drives a full case-B run on the dashboard's sample data, with the sample
// cards standing in for the Finder, Auditor and Preparer agents.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.removeAllListeners("warning");
const fx = await import("../../dashboard/src/data/fixtures.ts");
const dir = new URL("../sim-functions/", import.meta.url);
const block = (name) => new Function("$ref", "$env", readFileSync(new URL(name, dir), "utf8"));
const wrap = (xs) => xs.map((x, i) => ({ id: `row_${i}`, data: x })); // Sim table rows

const RUN_KEYS = ["run_id", "case_id", "status", "started_at", "finished_at", "docs_total", "cards", "items_found", "caught_by_auditor", "quotes_rejected", "repaired", "already_done", "needs_review", "rules_loaded", "rules_applied", "log"];
const CARD_KEYS = ["card_id", "run_id", "case_id", "doc_id", "patient_id", "patient_label", "urgency", "summary", "items", "order_draft", "email_subject", "email_body", "booking", "checks", "rules_applied", "status", "doctor_note", "created_at", "labels"];

test("generated blocks run a whole case end to end and produce contract rows", () => {
  const ref = {
    start: { case_id: "case-B" },
    getdocuments: { rows: wrap(fx.documents) },
    getpatients: { rows: wrap(fx.patients) },
    getorders: { rows: wrap(fx.orders) },
    getrules: { rows: wrap(fx.rules) },
  };
  ref.loadcase = { result: block("fp-load-case.js")(ref, {}) };
  const load = ref.loadcase.result;
  assert.equal(load.docs_total, fx.documents.filter((d) => d.case_id === "case-B").length);
  assert.equal(load.rules_loaded, 3);

  const results = [];
  for (const current of load.docs) {
    ref.loop = { currentItem: current };
    const sample = fx.cards.find((c) => c.doc_id === current.doc.doc_id);
    const found = (by) => (sample ? sample.items.filter((x) => x.found_by === by || x.found_by === "both").map((x) => ({ quote: x.quote, action: x.action, action_type: x.action_type, urgency: x.urgency })) : []);
    ref.finder = { items: found("finder") };
    ref.auditor = { items: found("auditor") };
    ref.mergefindings = { result: block("fp-merge-findings.js")(ref, {}) };
    const iteration = [ref.mergefindings];
    if (ref.mergefindings.result.has_followups) {
      ref.preparer = {
        summary: sample.summary, email_subject: sample.email_subject, email_body: sample.email_body,
        order_draft: sample.order_draft, booking: sample.booking,
        rules_applied: sample.rules_applied.filter((r) => r.rule_id !== "R-003"),
        items: sample.items.map((x) => ({ id: x.id, due_from: x.due_from, due_to: x.due_to })),
      };
      ref.checkcard = { result: block("fp-check-card.js")(ref, {}) };
      ref.recheckcard = { result: null };
      ref.repair = null;
      if (ref.checkcard.result.needs_agent_repair) {
        assert.ok(ref.checkcard.result.repair_prompt.length > 0);
        ref.recheckcard = { result: block("fp-recheck-card.js")(ref, {}) };
      }
      const picked = block("fp-pick-card.js")(ref, {});
      assert.deepEqual(Object.keys(picked.card_row), CARD_KEYS);
      iteration.push(ref.checkcard, ref.recheckcard, { result: picked });
    }
    results.push(iteration);
  }
  ref.eachdocument = { results };
  const run = block("fp-build-run.js")(ref, {});
  assert.deepEqual(Object.keys(run), RUN_KEYS);
  const sampleRun = fx.runs.find((r) => r.case_id === "case-B");
  assert.equal(run.status, "completed");
  assert.equal(run.docs_total, sampleRun.docs_total);
  assert.equal(run.cards, sampleRun.cards);
  assert.equal(run.items_found, sampleRun.items_found);
  assert.equal(run.caught_by_auditor, sampleRun.caught_by_auditor);
  assert.equal(run.rules_applied, sampleRun.rules_applied);
  assert.equal(run.needs_review, sampleRun.needs_review);
  assert.ok(run.log.length > load.docs_total, "log has entries for every document");
  assert.equal(run.log.at(-1).step, "finish");
  for (const step of ["plan", "read", "find", "prepare", "finish"]) assert.ok(run.log.some((e) => e.step === step), `log has ${step}`);
});

test("new-rule block saves a valid rule and refuses a duplicate", () => {
  const card = fx.cards.find((c) => c.card_id === "C-A-004");
  const base = { getrules: { rows: wrap(fx.rules) }, getcard: { rows: wrap([card]) }, start: { doctor_feedback: "Endo owns these." } };
  const ok = block("fp-new-rule.js")({ ...base, learner: { rule: "Route pending thyroid tests to the endocrinology team.", applies_when: "Thyroid test pending at discharge" } }, {});
  assert.equal(ok.ok, true);
  assert.equal(ok.rule_row.rule_id, "R-004");
  const dup = block("fp-new-rule.js")({ ...base, learner: { rule: fx.rules[1].rule, applies_when: fx.rules[1].applies_when } }, {});
  assert.equal(dup.ok, false);
});
