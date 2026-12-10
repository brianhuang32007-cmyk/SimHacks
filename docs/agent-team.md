# How the Frontpage agent team works

Every box below is a real Sim workflow, table or screen in this repo and in the team's Sim workspace.

![Frontpage agent team: how the workflows work together](agent-team.svg)

| Step | Who | Where it lives | What it does |
| :- | :- | :- | :- |
| 1 | Frontpage On Upload | `sim/on-upload/` | A new row in `fp_documents` starts the General Manager for that row's case |
| 2 | Frontpage General Manager | `sim/general-manager/` | Reads every report in the case (diagram below) and writes one card per report with follow-ups to `fp_cards`, plus a run report to `fp_runs`. Start input: `case_id`, `as_of` |
| 3 | Doctor dashboard | `dashboard/` | Reads `fp_cards` and `fp_runs` live through `src/app/api/fp/data`. The doctor approves, edits, labels or marks "not needed". Nothing is sent before approval |
| 4 | Frontpage Learning Manager | `sim/learning-manager/` | Turns a doctor's correction into a lesson, checks it in code, and stores it in `fp_rules`. Clinical changes are not learned. Start input: `card_id`, `doctor_action`, `doctor_words` |
| 5 | Memory | `fp_rules` | The General Manager loads these lessons at the start of the next run, and each card's `rules_applied` names the lessons it used |
| 6 | Frontpage Tracking Monitor | `sim/tracking-monitor/` | No AI. Every 5 minutes and daily at 07:00 UTC it finds cards due soon, overdue, waiting too long or needing review, and reports never processed, and writes one row to `fp_monitor` |

## Inside the General Manager, for each report

![General Manager: what happens to each report](agent-team-gm.svg)

- **Claude does the reading and writing.** The Finder and the Auditor read the report separately, and
  the Auditor never sees the Finder's answer. Repair fixes a quote that failed. The Writer prepares the
  card, order and patient message.
- **Code does the proving.** Every quote must appear word for word in the report. Due dates and
  existing orders are worked out in JavaScript, and nothing is ordered twice. A report whose agents
  fail goes to "Doc failed" instead of stopping the run.
- **Reports run in parallel.** The case is split into one branch per report, and the results are
  collected into one run report.

## Known gaps

- **Dashboard to Learning Manager inputs differ.** With `FP_LEARNER_WORKFLOW_ID` set, the dashboard
  sends `{ card_id, doctor_feedback }` (`dashboard/src/app/api/fp/actions/route.ts`). The Learning
  Manager expects `card_id`, `doctor_action` and `doctor_words`. Until one side changes, a lesson sent
  that way arrives without the doctor's words.
- **Two case workflows.** The workspace also has **Frontpage agent** (`workflows/frontpage-agent/`), an
  earlier single-workflow version of step 2. The General Manager is the one On Upload starts.
