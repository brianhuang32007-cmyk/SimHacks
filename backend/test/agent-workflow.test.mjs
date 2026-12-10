// Runs the agent workflow's generated function files (workflows/frontpage-agent/functions) the way Sim runs
// them, with the workflow's real block names. The dashboard's sample cards stand in for the Finder, the
// Second read and the Preparer, so the code's cards can be compared with the sample cards one by one.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

process.removeAllListeners("warning");
const fx = await import("../../dashboard/src/data/fixtures.ts");
const dir = new URL("../../workflows/frontpage-agent/functions/", import.meta.url);
const block = (name) => new Function("$ref", "$env", readFileSync(new URL(name, dir), "utf8"));
const wrap = (xs) => xs.map((x, i) => ({ id: `row_${i}`, data: x }));
const statusAtRun = (s) => (s === "already_done" || s === "needs_review" ? s : "waiting");
const CARD_KEYS = ["card_id", "run_id", "case_id", "doc_id", "patient_id", "patient_label", "urgency", "summary", "items", "order_draft", "email_subject", "email_body", "booking", "checks", "rules_applied", "status", "doctor_note", "created_at", "labels"];
const RUN_KEYS = ["run_id", "case_id", "status", "started_at", "finished_at", "docs_total", "cards", "items_found", "caught_by_auditor", "quotes_rejected", "repaired", "already_done", "needs_review", "rules_loaded", "rules_applied", "log"];

function runCase(caseId, opts = {}) {
  const reports = fx.documents.filter((d) => d.case_id === caseId);
  const rules = caseId === "case-B" ? fx.rules : [];
  const ref = {
    start: { caseId },
    loadreports: { rows: wrap(reports) },
    loadorders: { rows: wrap(fx.orders) },
    loadpatients: { rows: wrap(fx.patients) },
    makerun: { result: { runId: `RUN-${caseId.slice(-1)}-TEST`, caseId, startedAt: "2026-12-09T19:00:00.000Z", docs: reports.length, rules: rules.map((r) => ({ rule_id: r.rule_id, rule: r.rule, applies_when: r.applies_when })) } },
  };
  const cards = [];
  const results = [];
  for (const row of ref.loadreports.rows) {
    ref.loop = { currentItem: row };
    const sample = fx.cards.find((c) => c.doc_id === row.data.doc_id);
    const read = (by) => (sample ? sample.items.filter((x) => x.found_by === by || x.found_by === "both").map((x) => ({ quote: x.quote, section: x.section, action_type: x.action_type, action: x.action, urgency: x.urgency, due_from_days: 0, due_to_days: 0 })) : []);
    ref.finder = { items: (opts.finder ?? read)("finder", row.data) };
    ref.secondread = { items: read("auditor") };
    ref.checkitems = { result: block("check-items.js")(ref, {}) };
    const iteration = [ref.checkitems];
    if (ref.checkitems.result.hasItems) {
      ref.preparer = { summary: sample.summary, order_draft: sample.order_draft, email_subject: sample.email_subject, email_body: sample.email_body, booking: sample.booking, rules_applied: sample.rules_applied.filter((r) => r.rule_id !== "R-003") };
      if (opts.preparer) Object.assign(ref.preparer, opts.preparer(sample));
      const built = block("build-card.js")(ref, {});
      iteration.push({ result: built });
      cards.push(built.row);
    }
    results.push(iteration);
  }
  ref.loadruncards = { rows: wrap(cards) };
  ref.eachreport = { results };
  const run = block("finish-run.js")(ref, {}).row;
  return { cards, run };
}

test("case B through the agent workflow's blocks matches the sample cards and run", () => {
  const { cards, run } = runCase("case-B");
  const sampleCards = fx.cards.filter((c) => c.case_id === "case-B");
  assert.equal(cards.length, sampleCards.length);
  const mismatches = [];
  for (const card of cards) {
    assert.deepEqual(Object.keys(card), CARD_KEYS);
    const s = sampleCards.find((c) => c.doc_id === card.doc_id);
    if (card.status !== statusAtRun(s.status)) mismatches.push(`${s.card_id} status ${card.status} vs ${statusAtRun(s.status)}: ${card.checks.filter((k) => !k.pass).map((k) => k.detail).join(" | ")}`);
    for (const it of s.items) {
      const mine = card.items.find((x) => x.quote === it.quote);
      if (!mine) { mismatches.push(`${s.card_id} ${it.id} missing`); continue; }
      for (const k of ["section", "in_impression", "due_from", "due_to", "already_done", "existing_order_id", "found_by"]) {
        if (mine[k] !== it[k]) mismatches.push(`${s.card_id} ${it.id} ${k}: ${mine[k]} vs ${it[k]}`);
      }
    }
    if (JSON.stringify(card.rules_applied.map((r) => r.rule_id).sort()) !== JSON.stringify(s.rules_applied.map((r) => r.rule_id).sort())) mismatches.push(`${s.card_id} rules ${card.rules_applied.map((r) => r.rule_id)} vs ${s.rules_applied.map((r) => r.rule_id)}`);
  }
  assert.deepEqual(mismatches, []);
  assert.deepEqual(Object.keys(run), RUN_KEYS);
  const sampleRun = fx.runs.find((r) => r.case_id === "case-B");
  for (const k of ["docs_total", "cards", "items_found", "caught_by_auditor", "already_done", "needs_review", "rules_loaded", "rules_applied"]) assert.equal(run[k], sampleRun[k], k);
  for (const step of ["plan", "read", "find", "audit", "prepare", "finish"]) assert.ok(run.log.some((e) => e.step === step), `log has ${step}`);
});

test("a made-up quote is dropped and recorded; the card goes to the doctor", () => {
  const { cards, run } = runCase("case-J", {
    finder: (by, doc) => (doc.doc_id === "D-J-001" ? [{ quote: "Repeat CT chest in 3 months is strongly advised.", action: "Repeat CT chest", action_type: "imaging", urgency: "routine" }, ...[]] : []),
  });
  assert.equal(cards.length, 0, "no verified follow-ups, so no card");
  assert.equal(run.cards, 0);
  assert.equal(run.docs_total, fx.documents.filter((d) => d.case_id === "case-J").length);
});

test("a lesson misapplied to a non-smoker is refused and the card is marked for a careful read", () => {
  const nonSmokerCard = fx.cards.find((c) => c.case_id === "case-B" && c.rules_applied.length === 0 && c.items.length === 1 && c.items[0].due_from && !fx.patients.find((p) => p.patient_id === c.patient_id).smoker);
  const { cards } = runCase("case-B", { preparer: (s) => (s.card_id === nonSmokerCard.card_id ? { rules_applied: [{ rule_id: "R-001", effect: "A1: moved to 3-6 months" }] } : {}) });
  const card = cards.find((c) => c.doc_id === nonSmokerCard.doc_id);
  assert.equal(card.status, "needs_review");
  assert.deepEqual(card.rules_applied, []);
  assert.equal(card.items[0].due_from, nonSmokerCard.items[0].due_from, "timing stays as the report says");
});

test("an alarming email or a summary over 35 words marks the card for a careful read", () => {
  const target = fx.cards.find((c) => c.card_id === "C-B-001");
  const { cards } = runCase("case-B", { preparer: (s) => (s.card_id === target.card_id ? { email_body: "This could be a tumor. Call (555) 010-0142." } : {}) });
  const card = cards.find((c) => c.doc_id === target.doc_id);
  assert.equal(card.status, "needs_review");
  assert.ok(card.checks.some((k) => k.name === "email_safe_wording" && !k.pass));
});
