# Frontpage workflows in Sim

These are the Sim workflows for the Frontpage agent fleet, written as code with the Sim CLI. They live
in the team Sim workspace and read and write the `fp_` tables in [docs/contract.md](../docs/contract.md).
All data is synthetic. `.sim/` folders are not committed.

| Folder | Workflow in Sim | What it does | Starts from |
| :- | :- | :- | :- |
| `general-manager/` | Frontpage General Manager | Runs one case, or one uploaded document: loads memory (lessons and that patient's history), reads every document twice with Claude (Finder, Auditor), checks each quote in code, repairs and re-checks a rejected quote, writes approval cards to `fp_cards`, a run report to `fp_runs` and a note per card to `fp_patient_history` | Start input `case_id`, `as_of`, optional `doc_id` |
| `learning-manager/` | Frontpage Learning Manager | Turns a doctor's correction on a card into a memory entry in `fp_rules`, after a code check. Clinical changes are not learned | Start input `card_id` plus `doctor_words` or `doctor_feedback` (the dashboard's name for it), optional `doctor_action` |
| `tracking-monitor/` | Frontpage Tracking Monitor | Background monitor, no AI: finds cards that are due soon, overdue, waiting too long or need review, and documents never processed. Writes one row to `fp_monitor` | Every 5 minutes, daily at 07:00 UTC, or Start input `as_of` |
| `action-manager/` | Frontpage Action Manager | After a doctor approves a card, books one follow-up appointment in a sandbox (`fp_slots`, `fp_appointments`). No AI. Refuses a card that is not approved, retries past a taken slot, reads the booking back, and never books the same thing twice | Start input `card_id`, `approved_by`, `department`, `earliest_date` |
| `on-upload/` | Frontpage On Upload | When a row is inserted into `fp_documents`, runs the General Manager for that one document | Table trigger on insert, or Start |

## What was run (December 9, 2026, all on synthetic data)

- **case-J, 6 documents, real run:** 5 cards, 7 follow-ups, 1 already ordered, 1 sent for review, 1 document with no follow-up. About 20 seconds.
- **Learning:** a doctor's correction on a case-J card was stored as lesson R-004. The next fresh run on **case-B (24 documents)** loaded 4 lessons and applied R-004 on 10 cards. 21 cards, 37 follow-ups, 2 found only by the Auditor, 88 seconds, nobody touching it.
- **Repair path (dry run, Finder forced to misquote):** code rejected all 6 bad quotes, the Auditor still found the real follow-ups, and the repaired quote passed the re-check.
- **Upload:** inserting one test document (`D-UP-001`) started the fleet by itself and stored its card in about 14 seconds.
- **Action Manager, real run:** an approved card (`C-A-001`) hit the planted taken slot, booked the next open one and the read-back matched. A second run with the same input booked nothing new.
- **Dashboard payload:** the Learning Manager accepted `{ card_id, doctor_feedback }` in a dry run and produced a lesson.
- **Not run by us:** the daily 07:00 schedule firing on its own, and the dashboard calling the Learning Manager live.

## Not built

- The Action Manager is its own workflow. Nothing starts it automatically when a card is approved yet.
- The Arbitrator, the Investigator, the Legal researcher and its library, and the Improvement scorer
  from the fleet map are not built.
- Per-patient history is written by code, not by a Claude agent.
- Items with no stated timing go to a person as "needs review"; nothing sets a date for them.

## Connecting the dashboard

Set `FP_LEARNER_WORKFLOW_ID` in the dashboard's local config to the id of Frontpage Learning Manager.
The workflow accepts the payload the dashboard already sends.

## Hand it a new case

1. Add the case's documents to `fp_documents` with a new `case_id` (and its patients and existing orders
   to `fp_patients` and `fp_orders`).
2. Run the General Manager with that case id:
   `sim workflows run "Frontpage General Manager" --input '{"case_id":"<case id>","as_of":"<YYYY-MM-DD>"}'`
3. Read the result in `fp_runs` (counts and a line per document) and `fp_cards` (one card per document
   with follow-ups, with every check and the lessons applied).

## Teach it, then run a fresh case

1. Run the Learning Manager with a card id and the doctor's words.
2. Run the General Manager on another case. `fp_runs.rules_loaded` shows the memory it loaded, and each
   card's `rules_applied` names the lessons the writer used.

## Other folders

- `functions/` and `tests/`: the code checks and their tests (`node --test tests/`).
- `prompts/` and `schemas/`: the Claude agents' prompts and strict output formats.
- `fixtures/`: the dashboard's sample data exported for seeding, the three cases, and expected cards.
- `scripts/`: the export script and the Sim CLI runbook.
