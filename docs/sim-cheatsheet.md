# Sim workflows as code: one-page cheat sheet

Condensed from Sim's documentation (docs.sim.ai/workflows/code and the block pages, read on December 9,
2026). `sim workflows source create` writes its own guide into the workflow folder under `.sim/`; where
that guide and this page differ, the guide wins. Points marked "confirmed" were read in that guide or in
the SDK types it ships. No workflow has been applied or run yet.

## The loop

```bash
sim whoami                                                     # signed in, right workspace?
sim workflows source create --dir ./agent --workspace <id>     # starter + .sim/ guide, creates nothing yet
sim workflows source create --dir ./agent --workspace <id> --yes   # creates it, prints the workflow ID
sim workflows source params agent --full                       # every setting of a block, with options
sim workflows source catalog                                   # every block the file can use
sim workflows source resources                                 # tables, credentials, env names, files
sim workflows source check --dir ./agent && \
  sim workflows source apply --dir ./agent --yes --run '{"field":"value"}' --deploy
sim workflows run <workflowId> --input '{"field":"value"}'     # the active deployment; --draft for the draft
sim logs get <runId> --trace --no-include-workflow-state       # debug one run
```

- `check` compiles and type-checks. `apply --run` dry-runs the saved draft, and `--deploy` deploys only
  if that run completed.
- A dry run answers each write with a placeholder and lists it under `sideEffects`. `--allow <block>`
  sends one block's writes for real. `--draft` alone sends every write for real (confirmed).
- After every `apply`, read `workflow.ts` again: the tool rewrites it in its own form.
- Removing a block needs `--allow-delete`.
- Exit codes: 1 a run or check failed (the message names file and line), 5 stale (get into a fresh
  directory), 6 locked, 7 over a size limit, 9 rate limited (wait a minute), 10 busy, 13 not signed in,
  14 `--yes` missing.

## The file

```ts
// @sim-sdk 1
import { agent, codeFile, fn, response, t, trigger, workflow } from '@sim/workflow-sdk'

export default workflow('Name', { description: '…', variables: { count: { type: 'number', value: 0 } } }, ({ vars }) => {
  const start = trigger.start('Start', { inputFormat: { question: 'string' } })
  const answer = agent('Answer', {
    model: 'claude-sonnet-5-5',
    messages: [
      { role: 'system', content: '…' },
      { role: 'user', content: t`${start.question}` },
    ],
    responseFormat: {
      name: 'answer',
      strict: true,
      schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } },
    },
  })
  const check = fn('Check', { code: codeFile('./functions/check.js') })
  const done = response('Done', { body: { text: answer.text, ok: check.result.ok } })
  start.to(answer).to(check).to(done)
})
```

- Line 1 must be `// @sim-sdk N`. Imports come only from `'@sim/workflow-sdk'`. Copy import lines from
  `.sim/examples/cookbook.ts` and `agents.ts`.
- It is a declaration, not a program: `const x = builder('Name', params?, meta?)` and wiring statements
  only. No helper functions, no `for`, no `if`.
- Block names are string literals, unique, and not `loop`, `parallel` or `variable`.
- A builder is the block's dotted path in the catalog (`agent`, `api`, `table.insertRow`,
  `trigger.gmail.poller`). The HTTP request builder is `api`, with `retries` and `retryDelayMs`
  (confirmed).
- A Function block's outputs are `result`, `stdout` and `files`: what the code returns is read as
  `check.result.ok`, not `check.ok`.
- Claude model names the Agent block accepts include `claude-haiku-5-5`, `claude-sonnet-5-5` and
  `claude-opus-5-5` (confirmed in the SDK types).
- A table row: `table.insertRow('Log', { tableId: table('lessons'), data: { rule: start.rule } })`.
  `table.queryRows` outputs `rows` (`recent.rows[0].data.status`); `table.upsertRow` takes
  `conflictColumn` (confirmed).

## Values and references

| Write | Means |
| :- | :- |
| `` t`text ${a.field}` `` | text with references |
| `` js`${a.n} > 3` `` | JavaScript, stored exactly as written (conditions, inline function code) |
| `a.field`, `a.items[0]`, `a['x-y']` | another block's output |
| `vars.x` | a workflow variable |
| `env.NAME` | a secret or environment variable; never paste a key into the file |
| `credential('key')`, `table('key')`, `knowledgeBase('key')`, `file('folder/name.pdf')` | workspace resources by key |
| `childWorkflow('key')` | the child for `runWorkflow` |

- An agent's `responseFormat` fields and a trigger's `inputFormat` fields are typed outputs:
  `classify.category`, `start.question`.
- A block that never ran reads `null` (`''` in text) (confirmed).

## Function blocks

- One file per block: `fn('Score', { code: codeFile('./functions/score.js') })`. No imports between files.
- In a JavaScript file, `$ref.block.path` reads another block's output and `$env.NAME` a secret. `block`
  is the block's name lowercased with spaces and dots removed (`$ref.writecases.cases` for "Write
  cases"). Inside a container: `$ref.parallel.currentItem`, `$ref.loop.index`.
- In Python and shell files read an output as `<block.path>` and a secret as `{{NAME}}`.
- Return with `return { … }` in JavaScript, `__sim_result__ = { … }` in Python, and by printing
  `__SIM_RESULT__={…}` in shell.
- An uncaught error follows the block's error port, or fails the run.

## Branches, loops, parallel, wiring

```ts
const route = condition('By kind', { billing: js`${classify.category} === 'billing'`, else: true })
route.billing.to(logTicket)
route.else.to(notify)

const each = parallel.collection('Each batch', { collection: split.result.batches, batchSize: 5 }, (p) => {
  const work = fn('Work', { code: codeFile('./functions/work.js') }) // reads $ref.parallel.currentItem
  p.to(work)
})
each.to(grade)            // runs after every branch finishes
logTicket.onError(notify) // the error path; notify reads the message as logTicket.error
```

- `loop.for('N', { count }, body)`, `loop.forEach('N', { collection }, body)`, `loop.while`,
  `loop.doWhile`; `parallel.count(...)`, `parallel.collection(...)`. `batchSize` is 1 to 20.
- Inside a body: `p.index`, `p.currentItem`. After the container: `each.results[i]` lists branch i's
  body outputs; with one block in the body, `each.results[i][0]` (confirmed).
- `a.to(b, c)` fans out, `a.to(b).to(c)` chains. Wire a condition's branches, not the condition itself.
- An unhandled error in one parallel branch fails the whole run. Do not write the same workflow variable
  from several branches.
- Retry on any block, third argument: `{ retry: { enabled: true, maxTries: 3, waitBetweenTriesMs: 2000 } }`.
- Before one `response`, a Function picks the branch that ran with `??`.

## Calling a deployed workflow

```bash
curl -X POST "https://www.sim.ai/api/v2/workflows/$WORKFLOW_ID/execute" \
  -H "X-API-Key: $SIM_API_KEY" -H 'Content-Type: application/json' \
  -d '{"input": {"field": "value"}}'
```

- The reply is `{ data: { runId, workflowId, status, output, blockOutputs, error, … } }`. A run that
  failed can still be HTTP 200: read `data.status`.
- `"async": true` returns 202 with a status URL. It needs an API key or OAuth token, uses the deployed
  version and cannot be combined with `stream`. `executionTimeoutSeconds` can shorten the limit, not
  extend it.
- A chosen version: `{"input": {...}, "run": {"source": "deployment", "version": 3}}` (needs Write access).
