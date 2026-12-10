# Ideas

Candidates shaped for the four criteria in [criteria.md](criteria.md). **No idea is picked yet** and nothing here is built.

## The design every idea shares

1. **Plan.** Load the lessons table first, then read the case and write a plan.
2. **Work.** A Claude agent processes the records in batches.
3. **Check.** Code, not a model, proves the result: every row accounted for once, no duplicates, totals
   match.
4. **Fix and re-check.** Rows that fail go back with the exact error, until the checks pass or a retry
   limit is reached.
5. **Review.** A second, skeptical agent samples the output against the source and pushes back. The
   first agent revises.
6. **Learn.** Reviewer feedback after a case is saved as a rule in a Sim table. Every new run loads the
   rules and reports which ones it applied.

Because the design is shared, picking an idea is mostly picking the data and the story.

## Candidates

| # | Idea | The case judges hand over | Planted problems it catches | Notes |
| :- | :- | :- | :- | :- |
| 1 | Payroll auditor | Two weeks of clock-in records for about 60 workers, the pay register, a short policy file | A changed punch, unpaid overtime, an overlapping shift, a pay line off by cents | Best mix of hard and dependable |
| 2 | Invoice packet auditor | Dozens of files: purchase orders, delivery receipts, invoices | Overbilling, a duplicate invoice, a price that does not match the order | Strong, but invoices are a common demo |
| 3 | Store week close-out | A week of orders, payments and bank deposits | A missing deposit, a double-counted order, a refund booked wrong | Dependable, but the easiest problem here |
| 4 | Data migration agent | An old customer export of several hundred rows and the new format | Broken links between records, duplicates, lost rows | Solid, less of a story |
| 5 | Workflow doctor | A broken Sim workflow file and what it should do | A wrong condition, a broken reference, a missing error path | Closest to the judges' own work, highest risk of not finishing |

## Three later candidates, aimed at business back-office work

Scores are one teammate's judgment, out of 5.

| | 6. Billing leak auditor | 7. Access review agent | 8. Commission run agent |
| :- | :- | :- | :- |
| Job it takes over | Before invoices go out, check each one against the customer's contract and usage | Quarterly check of who has access to which system, for a security audit | Monthly sales commission payouts from deals and the pay plan |
| Case | Dozens of contract files, hundreds of usage rows, the draft invoices | Staff list plus access exports from dozens of systems | Hundreds of deals, the plan document, last month's statements |
| Hard problem | 5 | 4 | 5 |
| Catches any planted problem | 5 | 5 | 4 |
| Learns | 5 | 5 | 5 |
| Manager signs off | 5 (dollars recovered) | 4 (risk removed) | 5 |
| Few other teams will build it | 4 | 5 | 5 |

Why idea 6 scores well: the contracts and the usage rows are two independent sources that must agree
with each draft invoice, so any planted change shows up as a mismatch that code catches. A model reads
each contract and quotes the sentence behind every price; code checks the quote is real and recomputes
the invoice. A lesson is a company convention the documents do not state, which only a reviewer can
teach.

## Why idea 1 scored well among the first five

| Criterion | Why it fits |
| :- | :- |
| Hard problem | Pay rules stack (daily overtime, weekly overtime, breaks, exceptions) and messy punches need judgment. The agent reads the policy and resolves unclear punches |
| Runs on its own | Code recomputes every paycheck and compares it with the register to the cent, so any planted change shows up as a mismatch. The agent fixes the row and recomputes |
| Learns | Reviewer feedback is naturally a rule, such as "shift leads have approved overtime, do not flag them". It goes into the lessons table and the next run applies it |
| Manager signs off | The output is an exceptions report and a corrected pay file, usable on the next payroll run |

The pay rules come from the policy file inside each case. We do not claim to encode labor law.

What breaks first: a punch with no clock-out, a policy sentence that can be read two ways, and a case
whose columns are named differently from the sample.

Not doing: a custom front end, user accounts, charts.

## Earlier idea, set aside

A workflow test bench: point it at a deployed Sim workflow and it writes test cases, runs them and
reports what broke. It was planned before the criteria were known. It only reports problems, it runs
for under a minute and it has no memory between runs, so it misses three of the four criteria. Idea 5
is its reshaped form.
