# SimHacks

Our build for the Sim x Anthropic Hackathon (December 9, 2026, Sim HQ, San Francisco).

Status: planning. Nothing is built yet. This repository holds the shared context so everyone on the team
starts from the same page.

## What the event asks for

An agent that takes over a real responsibility. The judges give it a new case with a planted problem,
start it, and walk away. Full wording from the slides is in [docs/criteria.md](docs/criteria.md).

| Criterion | Weight | Short version |
| :- | :- | :- |
| Hard problem | 25% | Needs planning, checking and recovery. One prompt in a loop does not qualify |
| Runs on its own | 25% | Unattended on the judges' case: catches the planted problem, fixes it, re-checks, finishes |
| Learns | 25% | Carries reviewer feedback from earlier cases into a fresh run |
| Would your manager sign off? | 25% | Output good enough to use on a real problem on Monday |

## Where things are

| File | What it holds |
| :- | :- |
| [docs/criteria.md](docs/criteria.md) | The three requirements and the judging criteria, copied from the slides |
| [docs/ideas.md](docs/ideas.md) | Five candidate ideas scored against the criteria, and the design all of them share |
| [docs/build-notes.md](docs/build-notes.md) | Setup, Sim facts that shape the build, prompt rules, time plan, demo outline |
| [docs/sim-cheatsheet.md](docs/sim-cheatsheet.md) | One-page syntax reference for writing a Sim workflow as code |

## Open questions

- When does building stop, and how do we submit?
- What form does a judges' case take (a file, a folder, pasted text)?
- Which idea do we build? See the pick in [docs/ideas.md](docs/ideas.md).
