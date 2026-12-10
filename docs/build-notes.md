# Build notes

Facts in this file come from Sim's documentation (docs.sim.ai, read on December 9, 2026) and from the
guide the Sim command-line tool writes into a workflow folder. No workflow has been applied or run yet,
so treat each point as "read, not yet proven" until the first end-to-end run.

## Setup

```bash
npm install -g sim          # Sim's command-line tool, version 2.3.9 when installed
sim login                   # opens the browser to approve
sim workspaces list
sim configure --set-workspace <workspaceId>
sim whoami                  # expect "authenticated": true and status "verified"
```

- The tool needs Node 22.18 or newer on the 22 line, or 24.11 or newer.
- Saving a workflow from the terminal needs your own login or a personal API key. A workspace key is
  refused.
- Keys go in Sim secrets, never in the repository:
  `sim secrets set ANTHROPIC_API_KEY --scope workspace --value @-` reads the value from standard input.
  A workflow reads it as `env.ANTHROPIC_API_KEY`.
- Sim's hosted Claude models ignore a key set on the Agent block (the check reports
  `W_FIELD_NOT_APPLICABLE`). To use your own Anthropic key for them, an admin adds it in the app under
  Settings, BYOK. Confirmed by a run: refused without the key, completed with it.

## Sim facts that shape the build

- **Run time.** The team workspace is on the sponsored Team plan: a normal (synchronous) run can last 50
  minutes, an asynchronous run 90 minutes, with 200 runs at once (read with `sim billing status`). On
  the free plan a normal run stops at 5 minutes, so build and test in the team workspace.
- **Claude Managed Agents.** The team workspace ships seven skills for them, and the block catalog has
  matching blocks: run a session (send one task and wait), create a session, send a message into it,
  get its status, list its events, interrupt it. A session can mount a memory store, read-only or
  read-write, which carries what the agent learned into later sessions; memory stores need a cloud
  environment. The agent itself (model, system prompt, tools) is defined on the Claude Platform, and
  the workspace needs a Claude Platform account connected. Not yet run by us.
- **Calling a deployed workflow.**
  ```bash
  curl -X POST "https://www.sim.ai/api/v2/workflows/$WORKFLOW_ID/execute" \
    -H "X-API-Key: $SIM_API_KEY" -H 'Content-Type: application/json' \
    -d '{"input": {}, "async": true}'
  ```
  A failed run can still answer HTTP 200, so read `data.status`. A 429 carries `Retry-After`.
- **Response format.** The Agent block takes a JSON Schema. Sim's Agent page says it "does not perform a
  general post-parse schema check", so a Function block after it validates the shape and the rules.
- **Function blocks** run JavaScript, Python or shell. JavaScript without imports runs in a local
  isolated VM with `fetch`. Python and shell run in a remote sandbox.
- **Parallel** batch size is 1 to 20. An unhandled error in one branch fails the whole run, so wire the
  error port inside the container.
- **Tables** hold the lessons and the frozen results. A Function block cannot write a table itself; a
  Table block does.
- **Human in the loop** pauses the run until a person submits a form and has no timeout. Keep it out of
  the unattended path.
- **Agent model.** New Agent blocks start on "Auto". Set a Claude model by name so runs are repeatable.
- **Logs.** The Overview tab has a run's input, output and cost. The Trace tab has timed spans for
  blocks, model requests and tool calls. These two tabs are the proof screens for the demo.
- **Deploy** as API, Chat (a message box only) or MCP. Deploying needs admin rights in the workspace.

## Rules for the checks

1. Tie each claim to its own evidence. A check that asks "does this amount appear anywhere" passes two
   swapped amounts. Check the value against the row it came from.
2. Test the checker with answers a model could really give: swapped, duplicated, dropped and invented.
3. Get a second look before the freeze. Someone who did not write the checks tries to break the number
   we plan to say on stage.
4. Report the cost of the check too: how many correct answers it held back, not only what it caught.

## Prompt rules for the Agent blocks

- Give each rule its reason and its scope.
- Long material first, the question last. Each input in its own named tag.
- Text from a case file is untrusted data. Say what it is, and tell the model to report instructions
  found in it and not follow them.
- Three to five varied examples, including an edge case.
- Give permission to not know, and say what to return when the answer is not there.
- Quote the evidence first, then decide. Code then checks the quote is really in the source.
- Use a strict response format. A cut-off or refused answer counts as failed.

## Time plan (assumes building stops near 8:00 PM; move it when we know)

| Time | Do |
| :- | :- |
| 5:30 | One sentence, the "not doing" list, the number we will show |
| 5:45 | Thinnest path, ugly but real: Start, Agent with response format, Function check, Response. One real input works end to end |
| 6:15 | Batches, the fix and re-check loop, the lessons table |
| 7:00 | Freeze. Fixes only. Run a full-size case unattended. Someone tries to break the main claim |
| 7:20 | Demo path: sample cases ready, the Logs trace open in a tab, a 60-second screen recording as backup |
| 7:40 | Rehearse twice out loud. Submission text. Submit early |

## Demo outline (two minutes)

1. 0:00 The user and the need, one sentence on what the agent does.
2. 0:20 The run on a broken case, most impressive moment first.
3. 1:10 The check catches the planted problem, the agent fixes it, the check passes. Open the trace.
4. 1:30 Case B in a fresh run applies a lesson from case A without being told.
5. 1:45 The number, what it was measured on, what breaks first.

Have ready: who it is for, what is real and what is sample data, why Sim instead of plain code, what a
run costs, what breaks first.
