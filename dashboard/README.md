# Frontpage dashboard

The doctor's console for Frontpage: an inbox of approval cards, the source document with the buried
follow-up highlighted, the agent's step-by-step trace, runs, and the rulebook it learned. It runs on
sample data today; the backend plugs in at two files.

## Run it

```bash
cd dashboard
npm install
npm run dev        # http://localhost:3000
```

Needs Node 22.18+ or 24.11+. Production check: `npm run build`.

## Screens

The doctor is not technical, so every screen uses plain clinical words and shows each fact once.

| Route | Sidebar name | What it is |
| :- | :- | :- |
| `/overview` | Overview | Start page: how many reports need review, the agent pipeline, key numbers, the queue, lessons learned |
| `/inbox` | To review, Urgent, Read carefully, Already scheduled, Done | Cards grouped by urgency. The card shows the summary, labels, one "Next step", the message to the patient, Approve / Edit / Label / Not needed, the report with the follow-up highlighted, and "How it was checked" |
| `/inbox?label=…` | Labels | Gmail-style labels the doctor creates and applies ("Discuss with team", "Review with documentation", ...) |
| `/runs` | Agent runs | Past runs, a simulated replay, and "What last week taught this week" |
| `/runs/[id]` | | One run: numbers and the step-by-step log in plain sentences |
| `/rules` | What it learned | Each lesson: the doctor's words, what Frontpage now does, how often it was used, an on/off switch |
| `/documents` | All reports | Every report per week, opening in the viewer |

Keyboard: `j`/`k` move, `Enter` open, `a` approve, `e` edit, `l` label, `r` not needed, `⌘K` command
menu, `/` search, `Esc` close. Below 768 px the sidebar becomes a menu and the inbox shows the list or
the card.

## Where the backend plugs in

The dashboard runs on the sample data until the server has Sim credentials. Copy `.env.example` to
`.env.local`, fill in `SIM_API_KEY` and `SIM_WORKSPACE_ID`, and restart `npm run dev`: the screens then show
the live Sim tables in [`../docs/contract.md`](../docs/contract.md) (created and seeded by
`backend/scripts/seed-sim-tables.mjs`, see [`../docs/backend.md`](../docs/backend.md)).

| File | What it does |
| :- | :- |
| `src/lib/data.ts` | Same getters as before. Serves the sample data, or the live dataset once the store loads it |
| `src/lib/store.tsx` | Loads `/api/fp/data` on open and every 15 seconds; writes approve / edit / reject, new rules and labels to `/api/fp/actions` |
| `src/app/api/fp/data/route.ts` | Server route: reads the seven Sim tables with the key from `.env.local` |
| `src/app/api/fp/actions/route.ts` | Server route: updates card rows and labels, and saves rules after the backend's rule guard (or sends them to `FP_LEARNER_WORKFLOW_ID`) |
| `src/lib/sim-server.ts` | The Sim REST calls. Server only |
| `src/lib/backend/frontpage.js` | Generated copy of `backend/lib/frontpage.js`. Do not edit; run `node backend/scripts/build-sim-functions.mjs` |

`src/lib/types.ts` mirrors the Sim tables. If a table changes, change the type there first; the
compiler then shows every screen that needs an update.

Keep keys server-side: call Sim from a route handler or server action, never from the browser.

## Code map

| Folder | Contents |
| :- | :- |
| `src/app/(app)/` | The routes above |
| `src/components/shell/` | Sidebar, views and counts |
| `src/components/inbox/` | List, detail pane, actions |
| `src/components/document/` | Document viewer and page map |
| `src/components/trace/` | Agent trace timeline and check list |
| `src/components/runs/`, `src/components/rules/` | Runs, replay, case A to case B panel, rulebook |
| `src/components/ui/` | shadcn/ui components (Base UI). Read a file before using it: composition uses the `render` prop |
| `src/data/fixtures.ts` | Sample data only. `node scripts/check-fixtures.mjs` proves every quote, date and count in it |

Design rules for anything new: dense and calm like Linear or Cursor, one indigo accent, status color
only where it means something, IDs and dates in mono, keyboard first, every state designed (empty,
loading, error).
