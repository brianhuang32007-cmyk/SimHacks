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

| Route | What it is |
| :- | :- |
| `/inbox` | Cards waiting for the doctor, grouped by urgency. Detail pane: summary, prepared order, email and booking, Approve / Edit / Reject, the document with the buried line highlighted, the agent trace |
| `/runs` | Agent runs, a simulated live replay, and "Case A taught case B" |
| `/runs/[id]` | One run: metrics, full step log, rules loaded and applied |
| `/rules` | The rulebook learned from doctor edits and rejections |
| `/documents` | Every document per case, opening in the viewer |

Keyboard: `j`/`k` move, `Enter` open, `a` approve, `e` edit, `r` reject, `⌘K` command menu,
`/` search, `Esc` close.

## Where the backend plugs in

The UI never reads data directly. Two files are the seam:

| File | Today | Backend change |
| :- | :- | :- |
| `src/lib/data.ts` | Reads `src/data/fixtures.ts` | Read the Sim tables in [`../docs/contract.md`](../docs/contract.md) (same names and types) |
| `src/lib/store.tsx` | Approve / edit / reject and new rules live in browser state | Call the Sim workflows: update the card row, and send edits and rejections to the learner workflow |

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
