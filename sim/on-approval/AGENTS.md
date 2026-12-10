<!-- Written by the Sim CLI (`source get`); remove this line to keep your own edits. -->
# Sim workflow source

`workflow.ts` is a Sim workflow as TypeScript that Sim compiles; nothing in it runs. Read `.sim/AGENTS.md` before editing: the rules, the edit loop, patterns and exit codes.

Loop: write every file, then one chained command: `sim workflows source check --dir . && sim workflows source apply --dir . --yes --run '{…}' --deploy`; fix what it reports next. A starter (`.sim/starter.json`, no workflow yet) runs `create` in place of `apply`.
Exit codes: 0 ok, 1 errors, 5 stale (get a fresh copy and redo the edit), 12 `status`: the server changed.
