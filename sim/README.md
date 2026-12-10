# Frontpage workflows in Sim

These are the Sim workflows for the Frontpage agent fleet, written as code with the Sim CLI. They live
in the team Sim workspace and read and write the `fp_` tables in [docs/contract.md](../docs/contract.md).
All data is synthetic. `.sim/` folders are not committed.

| Folder | Workflow in Sim | What it does | Starts from |
| :- | :- | :- | :- |
| `general-manager/` | Frontpage General Manager | Runs one case: loads memory, reads every document twice with Claude (Finder, Auditor), checks each quote in code, repairs and re-checks a rejected quote, writes approval cards to `fp_cards` and a run report to `fp_runs` | Start input `case_id`, `as_of` |
| `learning-manager/` | Frontpage Learning Manager | Turns a doctor's correction on a card into a memory entry in `fp_rules`, after a code check. Clinical changes are not learned | Start input `card_id`, `doctor_action`, `doctor_words` |
| `tracking-monitor/` | Frontpage Tracking Monitor | Background monitor, no AI: finds cards that are due soon, overdue, waiting too long or need review, and documents never processed. Writes one row to `fp_monitor` | Every 5 minutes, daily at 07:00 UTC, or Start input `as_of` |
| `on-upload/` | Frontpage On Upload | Starts the General Manager for a case when a new document arrives | See its `workflow.ts` |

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
