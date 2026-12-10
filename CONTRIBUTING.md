# Rules for everyone working in this repository

This applies to every teammate and to any AI coding tool a teammate uses here. Read this file and
[docs/criteria.md](docs/criteria.md) in full before proposing or changing anything.

## What we are building

An agent for the Sim x Anthropic Hackathon, theme "The Hardest Thing You Owned": the agent takes over a
real job responsibility and carries it all the way through. After 8:00 PM the judges open our Sim
workspace, hand the agent a new case with something broken in it, start it and leave.

The idea is not picked yet. Candidates are in [docs/ideas.md](docs/ideas.md). Do not start building an
idea until the team has agreed on one.

## The four criteria, 25% each. Every decision is measured against them

1. **Hard problem.** A difficult, ambitious responsibility that needs planning, checking and recovery.
   One prompt in a loop does not qualify.
2. **Runs on its own.** On the judges' new case it runs unattended, catches the planted problem, fixes
   it, re-checks and finishes correctly.
3. **Learns.** It carries feedback from earlier cases into a fresh run and does not repeat a mistake,
   without being reminded.
4. **Would your manager sign off?** The output is good enough to use on a real problem on Monday.

If a piece of work does not raise one of these four, do not do it.

## Must-haves before 8:00 PM

- [ ] A real-sized case (hundreds of records or dozens of files) runs start to finish with nobody
      touching it, for 20 minutes or more if the case needs it.
- [ ] The agent does the work, checks its own output, fixes what is wrong and checks again. The final
      output shows the check before the fix and after it.
- [ ] A planted problem we did not write the agent around is caught. Test this with problems a teammate
      plants without telling the builder.
- [ ] Reviewer feedback on case A is stored outside the run. A fresh run on case B applies it and says
      which lesson it applied.
- [ ] The output is a deliverable a manager could use as is.
- [ ] Everything lives in the team Sim workspace: the agent, sample cases, the lessons, earlier runs,
      and a note that tells a judge how to hand it a new case and start it.
- [ ] Submission sent at 8:00 PM: the Sim workspace URL and every teammate's email, to the organizer
      address on the timeline slide.

## How we build

- **Use the organizers' design.** The team workspace ships skills for Claude Managed Agents: a Sim
  workflow hands the agent one task and waits, sends a reviewer's pushback into the same session, and
  mounts a memory store that carries lessons into later sessions. Build on that before inventing
  something else.
- **Code proves the result.** Counts, totals and "every record accounted for once" are checked by code,
  not by a model's opinion. A model reads and decides; code verifies.
- **Every step has an error path and a retry limit.** Nobody is watching the run.
- **Thinnest working path first.** One real input end to end, then depth. Freeze features at 7:00 PM.
- **Sample data only.** No real personal, customer or company data in cases, tables or this repository.
- **No secrets in the repository.** Keys live in the Sim workspace settings. Do not commit `.sim/`
  folders; they hold workspace identifiers.
- **Say only what you ran.** Do not call something working, tested or done unless you ran it and saw
  the result. Report failures as failures.
- **One workspace.** All work goes into the team Sim workspace, the one with the Managed Agent skills.

## Where things are

| File | What it holds |
| :- | :- |
| [docs/criteria.md](docs/criteria.md) | The full brief from the kickoff slides: prompt, requirements, judging, examples, timeline |
| [docs/ideas.md](docs/ideas.md) | Candidate ideas scored against the criteria |
| [docs/build-notes.md](docs/build-notes.md) | Setup, Sim facts that shape the build, check rules, time plan |
| [docs/sim-cheatsheet.md](docs/sim-cheatsheet.md) | Syntax reference for writing a Sim workflow as code |
