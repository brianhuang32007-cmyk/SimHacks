# The brief: prompt, requirements, judging, timeline

Copied from the kickoff slides (14 slides). Wording in quotes and tables is the organizers' own. Left
out on purpose because this repository is public: the venue Wi-Fi details, the credit claim link and
the organizer's email address.

## Theme (slide 1)

"The Hardest Thing You Owned. Build the agent that owns it now."

## The prompt (slide 4)

"Think back to your internship or job. Pick one responsibility you had to carry all the way through."

1. Did the work
2. Checked it
3. Caught your own mistakes
4. Got it reviewed
5. Fixed what came back
6. Did it again, a little better

"That loop is what ownership looks like. Now hand it to an agent."

## The challenge (slide 5)

"Build the agent that owns it now. It isn't enough for your agent to finish the task once."

- Keep working for a long time, without you.
- Remember what it learned.

## What your agent must do: three requirements (slide 6)

**01. Handle a real-sized case on its own**

- Too big for one shot: hundreds of records, dozens of files, many steps.
- Runs 20+ minutes unattended, and still finishes correctly.

**02. Loop until it's right**

- Does the work, checks its own output, fixes what's wrong, checks again.
- When a reviewer pushes back, it revises.

**03. Get better on the next case**

- Run case A, take the reviewer's feedback, then run case B in a fresh run.
- Avoids case A's mistakes without being reminded.

## The loop, across cases (slide 7)

"Case A teaches. Case B proves it."

| Step | What happens |
| :- | :- |
| Run case A | Work, check, fix, check |
| Review | Feedback, for example "You're overweighting…" |
| Memory | Lessons persist across runs |
| Fresh run: case B | Avoids A's mistakes, unprompted |

"The test: no one reminds it. What it learned on A shows up on B by itself."

## How we judge: "We hand it a broken case and walk away." (slide 8)

"At judging time we give your agent a new case with something broken in it, start it, and leave. When
we come back:"

- **Did it finish?** Without anyone touching it.
- **Did it catch the problem?** And fix it, and check the fix.
- **Did it learn?** It carries what it learned from your earlier cases into ours.
- **Would your old manager sign off?** On a real, hard problem someone would actually use this for.

## Judging criteria (slide 9)

| Criterion | Weight | What judges look for |
| :- | :- | :- |
| 1. Hard problem | 25% | A responsibility that was really difficult and ambitious, where the agent needed planning, checking and recovery. One prompt in a loop doesn't qualify. |
| 2. Runs on its own | 25% | On the judges' new case, the agent runs unattended, catches the planted problem, fixes it, re-checks and finishes correctly. |
| 3. Learns | 25% | It carries feedback from earlier cases forward and avoids repeating a mistake without being reminded. |
| 4. Would your manager sign off? | 25% | The output is good enough to use. It solves a real problem someone would use this for on Monday. |

## The organizers' three example ideas (slides 10 to 12)

| | The hiring pipeline (recruiting) | Closing the month (finance intern) | The bug no one wants (software intern) |
| :- | :- | :- | :- |
| The job | Screen 100 applicants against the role rubric, write up the shortlist, and draft outreach | Reconcile 300 transactions across a bank export, invoices and the ledger, then produce the close report | A flaky failure in a real open-source repo. Reproduce it, fix it, test it, open a PR |
| The loop | Score, justify, spot-check for consistency, revise | Match the records, flag mismatches, chase each one down, re-reconcile | Form a hypothesis, try a fix, run the tests, fail, revise |
| Review | "You're overweighting school name." | "These two are the same vendor under different names." | "This fixes the symptom, not the race condition." |
| Case B | A new role. It applies the hiring manager's calibration and keeps its scoring consistent | Next month's data. It applies the vendor aliases it learned and only flags what's actually new | A second bug in the same codebase. It goes straight for concurrency causes and reuses what it learned about the repo's structure |

Many teams will build one of these three. A different responsibility with the same shape stands out.

## Ways to build (slide 13)

- **Sim Chat.** Describe the agent in plain language and Sim builds the workflow.
- **Sim CLI.** Run workflows and manage Sim from the terminal: `bun add -g sim`, then `sim login`.
  Docs: docs.sim.ai/cli
- **Sim MCP.** Connect a coding tool to build, edit, deploy and run workflows: `https://mcp.sim.ai/mcp`.
  Docs: docs.sim.ai/mcp/overview

## Timeline and submission (slide 14)

- **Now:** build with your team until 8:00 PM.
- **8:00 PM:** email the submission to the organizer (address on the slide) with the Sim workspace URL
  and every teammate's email.
- **After 8:00 PM:** "We review every submission against the judging criteria."

The slides mention no live pitch. The Sim workspace is what the judges see.

## What this means for our design

- **The workspace is the demo.** It has to explain itself: a note on what the agent owns, how to hand
  it a case, where the lessons are, and earlier runs left in the logs.
- **A case must be easy for a judge to make and to break.** A table or file they can edit in a minute,
  or a workflow that generates a fresh case for them.
- **The planted problem must be caught by something dependable.** Code that proves the result (counts,
  totals, each record accounted for once) is more dependable than a model's opinion.
- **Fixing is not enough.** The agent runs the check again after the fix and shows that it passed.
- **Learning has to survive a fresh run.** Lessons live in storage outside the run and are loaded at
  the start of every run. The output names the lessons it applied.
- **Nobody is watching.** Every step needs an error path and a retry limit.
