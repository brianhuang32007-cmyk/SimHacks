# Sim CLI runbook (from `sim --help`, v2.3.9)

Nested help only prints reliably as `sim <group> <cmd> -h`, one call at a time. Chained help calls in a
single shell line are rejected by the CLI ("Do not explore commands by chaining nested --help calls").
Global flags: `-P, --profile <name>`, `--endpoint <url>`, `-w, --workspace <id>`, `--output <format>` (table|json|yaml|text).
Table and workflow arguments accept a name instead of an id when a workspace is set (ids start `tbl_`).

## 1. Sign in, workspaces, whoami
```
sim login [--method <oauth|api-key>] [--no-browser] [--read-only] [--expires-in <days>] [--callback-port <port>] [-y]
sim workspaces list [--sort-by <name|createdAt|updatedAt>] [--sort-order <asc|desc>] [--limit <n>]
sim configure --set-workspace <workspaceId>
sim whoami [--no-verify]
```

## 2. Tables
```
sim tables list [--search <value>] [--folder <path>] [--scope <active|archived>] [--limit <n>]
```
Create with typed columns (column types: string, number, currency, boolean, date, json, select; fields: name, type, required, unique):
```
sim tables create --name <table_name> --schema '{"columns":[{"name":"<id_col>","type":"string","required":true,"unique":true},{"name":"<num_col>","type":"number"},{"name":"<bool_col>","type":"boolean"},{"name":"<json_col>","type":"json"}]}' [--description <text>] [--folder <path>]
```
`--schema` also takes `@<file.json>` or `@-` (stdin).
Import a CSV, new table (name defaults to the filename) or existing table:
```
sim tables import <path/to/file.csv> --name <new_table_name> [--folder <path>] [--timezone <iana>] [--no-wait]
sim tables import <path/to/file.csv> --table-id <tableId> [--mode <append|replace>] [--mapping <json|@file>] [--create-columns <json|@file>] [-y]
```
`--mode replace` requires `-y`. Also `--file-id <id>` to import a file already in the workspace.
Insert rows from JSON (typed, alternative to CSV):
```
sim tables rows create <tableId> --rows @<rows.json>
sim tables rows create <tableId> --data '<json object>'
```
Upsert one row (replaces the whole row matching the unique column; omitted columns are cleared):
```
sim tables upsert <tableId> --data '<json object>' --on <unique_column>
```
List rows, with a filter:
```
sim tables rows list <tableId> [--limit <n>] [--cursor <value>]
sim tables rows query <tableId> --filter '{"field":"<col>","op":"eq","value":"<v>"}' [--sort '[{"field":"<col>","direction":"asc"}]'] [--limit <n>] [--cursor <value>]
```
Filter ops: eq, ne, gt, gte, lt, lte, in, nin, contains, ncontains, startsWith, endsWith, like, ilike, nlike, nilike, isEmpty, isNotEmpty, isNull, isNotNull. Groups: `{"all":[...]}` / `{"any":[...]}`.
Other: `sim tables rows count <tableId> --filter ...`, `sim tables get <tableId>`, `sim tables delete <tableId>`.

## 3. Workflows
```
sim workflows list [--search <value>] [--deployed-only] [--folder <path>] [--limit <n>]
```
Create from a source directory. A starter is written when `--dir` has no workflow.ts (read `<dir>/.sim/AGENTS.md`):
```
sim workflows source create --dir <./new> --workspace <workspaceId> [--name <name>] [--folder <path>]
```
Then check (local, no server), then create for real, optionally with a test run and deploy:
```
sim workflows source check --dir <./wf> [--strict] [--no-types]
sim workflows source create --dir <./wf> --yes [--name <name>] [--run '<json input>'] [--deploy] [--dry]
```
Existing workflow: get source, check, apply with a dry test run on the draft, deploy:
```
sim workflows source get <workflowIdOrName> --dir <./wf>
sim workflows source apply --dir <./wf> --yes --run '<json input>' [--deploy] [--allow-delete] [--dry]
sim workflows deploy <workflowId> [--name <label>] [--description <note>] [-y]
```
`--run` is repeatable; with several triggers name one: `--run '<triggerConst>={...}'`. Writes are stubbed in `--run`; sandboxed code really runs.
Other source commands: `source status --dir`, `source diff --dir`, `source find <block...> --dir`, `source resources`.
Run a deployed workflow, sync and async:
```
sim workflows run <workflowId> --input '<json>' [--select-output <blockName.path...>] [--execution-timeout-seconds <n>] [--run-id <value>] [--deployment-version <n>] [--draft]
sim workflows run <workflowId> --input '<json>' --async
```
`--input` also takes `@<file.json>` or `@-`. Dry run of the draft (writes stubbed): `sim workflows run <workflowId> --dry --input '<json>'`; `--allow <block>` sends one block's writes for real; `--mock <block>=<json>` fakes a block.
Logs with trace:
```
sim logs list --workflow <workflowId> [--level <info|error>] [--start-date <UTC ISO>] [--end-date <UTC ISO>]
sim logs get <runId> --trace --no-include-workflow-state
```

## 4. Block catalog and builder params
```
sim blocks list [--search <value>] [--category <blocks|tools|triggers>] [--capability <trigger>] [--source <builtin|custom>] [--include-sunset] [--limit <n>]
sim workflows source catalog [--workflow <idOrName>] [--dir <dir>] [--json]
sim workflows source params <builder> [--dir <./wf>] [--full] [--json]
```
`params` is offline but needs a cached catalog (run a `get`, `create` or `check` first; pass `--dir`). Builders to print:
```
sim workflows source params agent --dir <./wf>
sim workflows source params table.queryRows --dir <./wf>
sim workflows source params table.upsertRow --dir <./wf>
sim workflows source params parallel.collection --dir <./wf>
sim workflows source params trigger.schedule --dir <./wf>
sim workflows source params trigger.webhook --dir <./wf>
sim workflows source params runWorkflow --dir <./wf>
```
Whether each of those names exists is not confirmed by help (the examples in help are table.upsertRow, agent, trigger.schedule, slack.sendMessage, and the constructs loop, parallel, t, env). If a name is wrong the command names the closest one.

## 5. Secret from stdin
```
printf '%s' "<value>" | sim secrets set <SECRET_NAME> --scope workspace --value @- [--description <text>] [--unredacted]
```
Also: `sim secrets list`, `sim secrets delete <name>`. Use printf, not echo (a trailing newline becomes part of the value).

## 6. Knowledge base
```
sim kb create --name <name> [--description <text>] [--chunking-config <json|@file>] [--folder <path>]
sim kb documents upload <knowledgeBaseId> <path/to/file> [--name <name>] [--tag <value...>] [--recipe <default|plain|markdown|code>] [--lang <code>]
sim kb search --kb <knowledgeBaseId...> --query <text> [--top-k <1-100>] [--search-mode <vector|hybrid>] [--tag-filters <json|@file>] [--reranker-enabled]
```
Also: `sim kb list`, `sim kb documents list <knowledgeBaseId>`, `sim kb connectors`, `sim kb from-workspace-files`.

## Not found in help
- A way to pass table column `unique` via CSV import (schema comes from `tables create --schema` or from the CSV).
- Workspace "create" (only list, get, update, fork, push, pull, source were listed).
