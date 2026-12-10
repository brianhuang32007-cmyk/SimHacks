# Frontpage agent (Sim workflow)

Frontpage reads every test report in full, finds follow-ups that sit deep in the report but not in the
summary the doctor reads, checks each one, and prepares a card the doctor approves with one click.
Doctor edits become lessons the agent applies on the next run.

## Run the agent

Open the workflow **Frontpage agent** and run it with `{"caseId": "case-J"}` (6 reports, about 1.5 minutes)
or `{"caseId": "case-B"}` (24 reports). Then walk away. It:

1. Loads the lessons in `fp_rules`, the case's reports, existing orders and patients.
2. For each report: a Finder reads it in full, a Second read looks for anything the Finder missed
   without seeing its answer, and code checks every quote word for word, computes due dates from the
   report date, and looks up existing orders so nothing is ordered twice.
3. A Preparer writes the doctor's card (one-sentence summary, order, calm patient message, booking)
   and applies matching lessons. Code checks the card and marks it for a careful read if a check fails.
4. Cards go to `fp_cards` and the run with its log to `fp_runs`, under a new run id.

First real run: RUN-J-MXGZAKXI read 6 reports, wrote 5 cards with 8 follow-ups, 2 of them found only
by the second read, and applied 3 lessons. It caught the buried lung nodule and the pending pathology,
and marked an already booked scan as already scheduled.

Other team workflows: **Frontpage Tracking Monitor** and **Frontpage Learning Manager**.

## What is in this workspace

| Table | What it holds (sample data, no real patients) |
| :- | :- |
| `fp_patients` | 30 synthetic patients |
| `fp_documents` | 54 test reports across three weeks: last week (case A), this week (case B), a sample set (case J) |
| `fp_orders` | 15 orders that already exist, so the agent does not order a test twice |
| `fp_cards` | 40 cards prepared for the doctor: summary, next step, patient message, checks, lessons applied, labels |
| `fp_runs` | 2 agent runs with their full step logs (about 20 minutes each) |
| `fp_rules` | 3 lessons the agent learned from the doctor's edits on case A and applied on case B |
| `fp_labels` | The doctor's labels, like Gmail labels ("Discuss with team", "Review with documentation") |

These are the same rows the doctor dashboard shows.

## Doctor dashboard and code

- Repository: https://github.com/brianhuang32007-cmyk/SimHacks
- Dashboard: `dashboard/` (Next.js). Run with `cd dashboard && npm install && npm run dev`.
- Agent workflow source: `workflows/frontpage-agent/`.
- Data contract for these tables: `docs/contract.md`.
- Build plan: `docs/FRONTPAGE_BUILD_PLAN.md`.

## How the pieces fit

1. A run reads every report in a case, finds follow-ups, has a second independent read look for
   misses, checks quotes, dates and existing orders in code, and repairs what fails.
2. It writes one card per report to `fp_cards` and a run log to `fp_runs`.
3. The doctor approves, edits, labels or marks "not needed" in the dashboard. Nothing is sent before
   approval.
4. Edits and "not needed" reasons become rows in `fp_rules`, loaded at the start of the next run.
