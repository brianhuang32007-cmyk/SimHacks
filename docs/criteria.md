# Requirements and judging criteria

Copied from photos of the kickoff slides (slides 06, 08 and 09). Slides 01 to 05 and 07 are not recorded
here, so the build stop time, the case format and the submission steps are still unknown.

## What your agent must do: three requirements (slide 06)

**01. Handle a real-sized case on its own**

- Too big for one shot: hundreds of records, dozens of files, many steps.
- Runs 20+ minutes unattended, and still finishes correctly.

**02. Loop until it's right**

- Does the work, checks its own output, fixes what's wrong, checks again.
- When a reviewer pushes back, it revises.

**03. Get better on the next case**

- Run case A, take the reviewer's feedback, then run case B in a fresh run.
- Avoids case A's mistakes without being reminded.

## How we judge: "We hand it a broken case and walk away." (slide 08)

At judging time we give your agent a new case with something broken in it, start it, and leave. When we
come back:

- **Did it finish?** Without anyone touching it.
- **Did it catch the problem?** And fix it, and check the fix.
- **Did it learn?** It carries what it learned from your earlier cases into ours.
- **Would your old manager sign off?** On a real, hard problem someone would actually use this for.

## Judging criteria (slide 09)

| Criterion | Weight | What judges look for |
| :- | :- | :- |
| 1. Hard problem | 25% | A responsibility that was really difficult and ambitious, where the agent needed planning, checking and recovery. One prompt in a loop doesn't qualify. |
| 2. Runs on its own | 25% | On the judges' new case, the agent runs unattended, catches the planted problem, fixes it, re-checks and finishes correctly. |
| 3. Learns | 25% | It carries feedback from earlier cases forward and avoids repeating a mistake without being reminded. |
| 4. Would your manager sign off? | 25% | The output is good enough to use. It solves a real problem someone would use this for on Monday. |

## What this means for the design

- A case has to be easy for a judge to hand over and to break: a file or folder they can edit in a minute.
- The planted problem must be caught by something dependable. Code that proves the result (counts,
  totals, each row accounted for once) is more dependable than a model's opinion.
- Fixing is not enough. The agent has to run the check again after the fix and show that it passed.
- Learning has to survive a fresh run, so the lessons live in storage outside the run and are loaded at
  the start of every run.
- The run is long and nobody is watching, so every step needs an error path and a retry limit.
