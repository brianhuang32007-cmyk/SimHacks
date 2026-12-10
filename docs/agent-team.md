# How the Frontpage agent team works

Every box below is a real Sim workflow, table or screen in this repo and in the team's Sim workspace.

![Frontpage agent team: eight workflows and the doctor](agent-team.svg)

| Step | Who | Where it lives | What it does |
| :- | :- | :- | :- |
| 1 | Frontpage On Upload | `sim/on-upload/` | A new row in `fp_documents` runs the General Manager for that one document |
| 2 | Frontpage General Manager | `sim/general-manager/` | Reads every report in the case, or one uploaded report (diagram below), with the lessons and that patient's history, and writes one card per report with follow-ups to `fp_cards`, a run report to `fp_runs` and a note per card to `fp_patient_history`. Start input: `case_id`, `as_of` |
| 3 | Doctor dashboard | `dashboard/` | Reads `fp_cards` and `fp_runs` live through `src/app/api/fp/data`. The doctor approves, edits, labels or marks "not needed". Nothing is sent before approval |
| 4 | Frontpage Learning Manager | `sim/learning-manager/` | Turns a doctor's correction into a lesson, checks it in code, and stores it in `fp_rules`. Clinical changes are not learned. Start input: `card_id` plus `doctor_words` (or the dashboard's `doctor_feedback`) |
| 5 | Memory | `fp_rules` | The General Manager loads these lessons at the start of the next run, and each card's `rules_applied` names the lessons it used |
| 6 | Frontpage On Approval | `sim/on-approval/` | When a card's status changes to approved or edited, picks the first open imaging or lab item and starts the Action Manager for it |
| 7 | Frontpage Action Manager | `sim/action-manager/` | No AI. After the doctor approves a card, books one follow-up appointment in a sandbox (`fp_slots`, `fp_appointments`). Refuses a card that is not approved, retries past a taken slot, reads the booking back, never books twice. Start input: `card_id`, `approved_by`, `department`, `earliest_date` |
| 8 | Frontpage Tracking Monitor | `sim/tracking-monitor/` | No AI. Every 5 minutes and daily at 07:00 UTC it finds cards due soon, overdue, waiting too long or needing review, and reports never processed, and writes one row to `fp_monitor` |
| 9 | Frontpage Improvement Scorer | `sim/improvement-scorer/` | No AI. Daily at 07:30 UTC it scores every run (needs-review rate, failed-check rate, lessons applied, how doctors decided) into `fp_scores` and says whether the latest run is better, worse or unchanged |
| 10 | Frontpage Legal Researcher | `sim/legal-researcher/` | For a planned step, searches the legal and policy knowledge base, has Claude quote the passages that apply with their source, checks every quote is in the retrieved text, and writes a question for a compliance lead. It gives no ruling |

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

- **Two case workflows.** The workspace also has **Frontpage agent** (`workflows/frontpage-agent/`), an
  earlier single-workflow version of step 2. The General Manager is the one On Upload starts.
