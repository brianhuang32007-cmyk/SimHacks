# SimHacks

Our build for the Sim x Anthropic Hackathon (December 9, 2026, Sim HQ, San Francisco).

**Start here: read [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/criteria.md](docs/criteria.md) before anything
else.** They hold the rules every teammate follows and the full brief from the kickoff slides. If you
work with an AI coding tool, have it read both files first.

Status: planning. The idea is not picked and nothing is built yet. Building stops at 8:00 PM.

## What the event asks for

An agent that takes over a real job responsibility. After 8:00 PM the judges open our Sim workspace,
give the agent a new case with a planted problem, start it, and walk away.

| Criterion | Weight | Short version |
| :- | :- | :- |
| Hard problem | 25% | Needs planning, checking and recovery. One prompt in a loop does not qualify |
| Runs on its own | 25% | Unattended on the judges' case: catches the planted problem, fixes it, re-checks, finishes |
| Learns | 25% | Carries reviewer feedback from earlier cases into a fresh run |
| Would your manager sign off? | 25% | Output good enough to use on a real problem on Monday |

## Where things are

| File | What it holds |
| :- | :- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Team rules, the must-have checklist, how we build |
| [docs/criteria.md](docs/criteria.md) | The full brief: prompt, three requirements, judging, example ideas, timeline |
| [docs/ideas.md](docs/ideas.md) | Candidate ideas scored against the criteria |
| [docs/build-notes.md](docs/build-notes.md) | Setup, Sim facts that shape the build, check rules, time plan |
| [docs/sim-cheatsheet.md](docs/sim-cheatsheet.md) | One-page syntax reference for writing a Sim workflow as code |
| [docs/FRONTPAGE_BUILD_PLAN.md](docs/FRONTPAGE_BUILD_PLAN.md) | Frontpage build plan: architecture, data contracts, state machine, prompts, tests. The implementation target |
| [frontpage-context.md](frontpage-context.md) | Original Frontpage concept draft (nine-agent design), kept for reference |
| [docs/backend.md](docs/backend.md) | Backend: deterministic checks, Sim Function blocks, table seeds, how to wire and run them |
| [docs/stats.md](docs/stats.md) | Stats: how big the missed follow-up problem is, what it costs, why it persists |
| [Pitch deck](https://claude.ai/artifact/WC9uFF3QvcJkwNoY9yAMo5#slide-679a87acbf57) | Frontpage: no finding left unowned. Our pitch deck |
| [docs/knowledge-bases.md](docs/knowledge-bases.md) | The four Sim knowledge bases in the folder Frontpage: what each holds, which agents may search it, tags, ready-made queries. Rebuild kit in [scripts/knowledge/](scripts/knowledge/README.md) |
| [docs/research-references.md](docs/research-references.md) | Research index: every source in the research base, how it is stored, its use, and verified quotes for the pitch |

## Open questions

- Which idea do we build? See [docs/ideas.md](docs/ideas.md).
- What form does a judges' case take? The slides do not say, so our workspace has to make it obvious.
