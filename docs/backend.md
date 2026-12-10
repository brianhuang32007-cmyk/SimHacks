# Frontpage backend: deterministic checks, Sim Function blocks, tables

Everything here is plain code that checks the agents' work. It reads and writes the seven tables in
[contract.md](contract.md), the same ones the dashboard reads. The agents read and decide; this code decides
what is true: quotes, dates, order matches, rule use, wording, card status and run counts.

| Path | What it is |
| :- | :- |
| [backend/lib/frontpage.js](../backend/lib/frontpage.js) | The library. No imports, so it runs in Node tests and in Sim Function blocks |
| [backend/sim-functions/](../backend/sim-functions/) | Generated Function block files, one per block. Do not edit; regenerate |
| [backend/scripts/build-sim-functions.mjs](../backend/scripts/build-sim-functions.mjs) | Regenerates the block files from the library |
| [backend/seed/](../backend/seed/) | Table schemas (`tables.json`) and synthetic rows as CSV (patients, documents, orders, starter labels, sample rules) |
| [backend/scripts/seed-sim-tables.mjs](../backend/scripts/seed-sim-tables.mjs) | Creates the seven tables in the workspace and loads the rows. Dry run unless `--yes` |
| [backend/scripts/run-case.mjs](../backend/scripts/run-case.mjs) | Starts the deployed workflow on a case and waits, like a judge |
| [backend/scripts/mock-sim-api.mjs](../backend/scripts/mock-sim-api.mjs) | Local stand-in for the Sim tables API, to try the dashboard's live mode without credentials (synthetic data) |
| [backend/test/](../backend/test/) | Tests: replay of every dashboard sample card, wrong answers a model could give, the block files end to end |

## In the team's agent workflow

The running Sim workflow is [workflows/frontpage-agent](../workflows/frontpage-agent/). Its three code
blocks are generated from this library: `Check items` calls `checkItems` (merge the two reads, exact
quotes, report-based due dates, contradictions, patient-scoped orders), `Build card` calls `finishCard`
(card text, lessons, timing from an applied lesson, status), and `Finish run` calls `runCounts`. The
test `backend/test/agent-workflow.test.mjs` runs those files with the workflow's block names on case B.
After changing the library, regenerate and apply the workflow in Sim (`sim workflows source apply`).

## Alternative wiring: one block per step

Block names matter: each block file reads other blocks by name (`Load case` is read as `loadcase`). If
you name a block differently, change the reference in `backend/scripts/build-sim-functions.mjs` and
regenerate, or edit the last lines of the copied file.

| # | Block (name) | Type | Reads | Gives |
| :- | :- | :- | :- | :- |
| 1 | `Start` | Start, input `case_id` | | `case_id` (`case-A`, `case-B`, `case-J`, or a judge's case) |
| 2 | `Get documents`, `Get patients`, `Get orders`, `Get rules` | Table query | fp_documents (filter `case_id`), fp_patients, fp_orders, fp_rules | `rows` |
| 3 | `Load case` | Function `fp-load-case.js` | the four queries | `run_id`, `docs` (one `{doc, patient, orders}` each), `rules`, `rules_loaded`, `run_row`, `log` |
| 4 | (optional) insert fp_runs | Table insert | `loadcase.result.run_row` | the dashboard shows the run as `running` |
| 5 | `Each document` | Loop over `loadcase.result.docs` | | body below runs per document |
| 5a | `Finder` | Agent | `loop.currentItem.doc.text` | `items: [{quote, action, action_type, urgency}]` |
| 5b | `Auditor` | Agent, independent: never sees Finder output | same document | same shape as Finder |
| 5c | `Merge findings` | Function `fp-merge-findings.js` | Finder, Auditor | `items` (A1.. in document order, `found_by`), `has_followups` |
| 5d | Condition | | `mergefindings.result.has_followups` | stop here for documents with nothing to follow up |
| 5e | `Preparer` | Agent | merged items, patient, `loadcase.result.rules` | `summary`, `email_subject`, `email_body`, `order_draft`, `booking`, `rules_applied: [{rule_id, effect}]`, `items: [{id, due_from, due_to, urgency, action}]` |
| 5f | `Check card` | Function `fp-check-card.js` | the above | `final`, `needs_agent_repair`, `repairs`, `repair_prompt`, `card_row` when final |
| 5g | Condition | | `checkcard.result.needs_agent_repair` | |
| 5h | `Repair` | Agent | `checkcard.result.repair_prompt` plus the document | the fields it fixed: `items` (re-extracted quotes) and/or `summary`, `email_body`, ... |
| 5i | `Recheck card` | Function `fp-recheck-card.js` | Repair, `checkcard.result` | attempt-2 checks and the final `card_row` |
| 5j | `Pick card` | Function `fp-pick-card.js` | Check card, Recheck card | `card_row` from whichever ran |
| 5k | insert fp_cards | Table insert | `pickcard.result.card_row` | one card |
| 6 | `Build run` | Function `fp-build-run.js` | `loadcase.result`, `eachdocument.results` | the fp_runs row (counts from the cards, log in time order) |
| 7 | upsert fp_runs | Table upsert, `conflictColumn: run_id` | `buildrun.result` | |
| 8 | Response | | `buildrun.result` | |

The repair loop is one round on purpose: attempt 1, the named agent fixes only what failed, attempt 2. A
check that fails twice makes the card `needs_review` for the doctor; nothing is dropped. Some failures
are fixed by code at once and show up as a failed attempt-1 check followed by a passed attempt-2 check:
wrong date math, an order match the code does not confirm, and rule references that are invalid.

`repair_prompt` is ready to paste into the Repair agent's user message, for example:

```text
Your output failed these checks. Fix only these and return the same structured output:
- quote_in_document (A2): A2 quote not found word for word in D-B-014: "Dedicated pituitary MRI in 12 months is recommended"
```

## Learner workflow: a doctor's edit or rejection becomes a rule

Start (`card_id`, `doctor_feedback`) → `Get card` (fp_cards by `card_id`) and `Get rules` → `Learner`
agent (proposes `rule` and `applies_when`) → `New rule` Function `fp-new-rule.js` → Condition `ok` →
insert `newrule.result.rule_row` into fp_rules. The block refuses empty, duplicate, conflicting or
instruction-like rules, numbers the rule (`R-004`), and flags rules that change follow-up timing in
`warnings`. The build plan treats timing as a clinical decision, so keep such a rule only with the doctor's
explicit approval. Rules that only change matching or routing are the safe kind.

## What the code checks

| Check (`checks[].name`) | Rule |
| :- | :- |
| `quote_in_document` | The quote appears word for word in the document, inside one section. A quote that differs only in spacing or dashes is replaced with the exact source text. The section and `in_impression` come from where the quote really is, not from the agent |
| `due_date_math` | Calendar math from `doc_date` with month-end clamping. The interval must come from the quote, or from an active rule the card applied to that item. Another sentence giving a different interval for the same test (for example 6 weeks in FINDINGS and 3 months in RECOMMENDATIONS) is a contradiction: no date, the doctor decides. No interval means no date, never an invented one |
| `existing_order_lookup` | Only this patient's orders. A completed order on the report date is the study that produced the report, not the follow-up. A scheduled order placed before the report counts only through an active "scheduled inside the due window" rule (R-003) |
| `summary_length` | At most 35 words and names the patient |
| `email_safe_wording` | No alarming words (cancer, malignant, tumor, carcinoma) and the clinic phone (555) 010-0142 |
| `rule_ids_exist` | Every applied rule exists and is active. A smoker rule only applies to a patient marked as a smoker |
| `timing_change_has_rule` | Any due window that differs from the report names the rule that set it |

Two dashboard sample cards come out differently on purpose: C-A-005 (the report gives no time for
reviewing the pending culture, so the code sets no date and the card needs the doctor) and C-A-017 (the
code finds the echo order ORD-3006 that the sample agent missed).

## Set up and run

```bash
node --test backend/test/*.test.mjs               # 59 tests, no network
node backend/scripts/build-sim-functions.mjs      # after any library change
node backend/scripts/export-seed.mjs              # CSVs from the dashboard sample data
sim login && sim configure --set-workspace <id>
node backend/scripts/seed-sim-tables.mjs          # dry run: what it would create
node backend/scripts/seed-sim-tables.mjs --yes    # skips tables that already exist; IDs go to backend/.env.tables.local
SIM_API_KEY=... FP_WORKFLOW_ID=... node backend/scripts/run-case.mjs case-J
```

The block files are about 44 KB each because each carries the whole library. If Sim refuses a file as too
large, say so and we split the library per block.
