# Frontpage data contract

The Sim workflows, the demo data and the doctor dashboard all read and write these six Sim tables.
Table IDs live only in a local, ignored config file (`dashboard/.env.local`), never in this repository.
All data is synthetic. No real patient information anywhere.

## Tables

| Table | One row is | Columns |
| :- | :- | :- |
| `fp_patients` | a demo patient | `patient_id` (unique, `P-1001`), `name`, `age` (number), `sex` (`F`/`M`), `smoker` (boolean, current smoker), `pcp` (primary doctor name) |
| `fp_documents` | one clinical document | `doc_id` (unique, `D-A-001`), `case_id` (`case-A`, `case-B`, `case-J`), `patient_id`, `doc_type` (`imaging`, `lab`, `pathology`, `discharge`, `specialist_letter`, `ed_note`), `ordered_for` (why it was ordered), `doc_date` (`YYYY-MM-DD`), `title`, `text` (the full document) |
| `fp_orders` | an order or appointment that already exists | `order_id` (unique), `patient_id`, `order_type` (`imaging`, `lab`, `biopsy`, `referral`, `medication`, `other`), `description` (for example `CT chest without contrast`), `ordered_date` (`YYYY-MM-DD`), `status` (`scheduled` or `completed`) |
| `fp_cards` | one approval card for the doctor (one per document that has follow-ups) | `card_id` (unique), `run_id`, `case_id`, `doc_id`, `patient_id`, `patient_label` (`Maria Lopez, 58`), `urgency` (`urgent`, `soon`, `routine`), `summary` (one sentence, at most 35 words), `items` (json, list of Action items below), `order_draft`, `email_subject`, `email_body`, `booking`, `checks` (json, list of Check results below), `rules_applied` (json, list of `{rule_id, effect}`), `status`, `doctor_note`, `created_at` (ISO time), `labels` (json, list of `label_id`s the doctor applied) |
| `fp_runs` | one run of the agent over a case | `run_id` (unique), `case_id`, `status` (`running`, `completed`, `failed`), `started_at`, `finished_at`, `docs_total`, `cards`, `items_found`, `caught_by_auditor`, `quotes_rejected`, `repaired`, `already_done`, `needs_review`, `rules_loaded`, `rules_applied` (all numbers), `log` (json, list of `{at, step, detail}`) |
| `fp_labels` | a doctor's label, like a Gmail label | `label_id` (unique), `name` (`Discuss with team`), `color` (`gray`, `blue`, `green`, `amber`, `red`, `purple`, `teal`, `pink`) |
| `fp_rules` | one learned rule | `rule_id` (unique, `R-001`), `rule` (one instruction), `applies_when`, `learned_from` (card_id), `doctor_feedback` (the doctor's words), `active` (boolean), `created_at` |

Card `status` values: `waiting` (needs the doctor), `approved`, `edited` (approved after an edit),
`rejected`, `already_done` (the follow-up is already ordered; nothing to approve), `needs_review`
(a check failed twice or confidence is low; the doctor must read it).

Starter labels: Discuss with team, Review with documentation, Call patient, Waiting on records, Second
opinion, Raise at next visit. Doctors add, rename and delete their own; deleting a label removes it from
every card.

## Action item (inside `fp_cards.items`)

```json
{
  "id": "A1",
  "quote": "7 mm solid nodule in the right upper lobe. Follow-up CT chest in 6-12 months is recommended.",
  "section": "FINDINGS",
  "in_impression": false,
  "action_type": "imaging",
  "action": "Repeat CT chest without contrast",
  "due_from": "2027-06-02",
  "due_to": "2027-12-02",
  "urgency": "routine",
  "already_done": false,
  "existing_order_id": null,
  "found_by": "both",
  "verified": true,
  "notes": "Quote found word for word in FINDINGS. Not in IMPRESSION. No matching order."
}
```

`found_by` is `finder`, `auditor` or `both`. `in_impression: false` means the follow-up was buried:
it does not appear in the summary section the doctor reads.

## Check result (inside `fp_cards.checks`)

```json
{ "name": "quote_in_document", "pass": true, "detail": "A1 quote found in FINDINGS", "attempt": 1 }
```

Names used: `quote_in_document`, `due_date_math`, `existing_order_lookup`, `summary_length`,
`email_safe_wording`, `rule_ids_exist`, `timing_change_has_rule`. `attempt` is 1 for the first check
and 2 for the re-check after the agent repaired its own output.

## Document text format

Plain text. A section starts on a line that begins with an all-caps heading followed by a colon, for
example `FINDINGS:` or `IMPRESSION:`. Headings used: `CLINICAL HISTORY`, `TECHNIQUE`, `COMPARISON`,
`FINDINGS`, `IMPRESSION`, `ADDENDUM`, `RESULTS`, `INTERPRETATION`, `HOSPITAL COURSE`,
`PENDING AT DISCHARGE`, `DISCHARGE PLAN`, `ASSESSMENT`, `PLAN`, `RECOMMENDATIONS`, `DIAGNOSIS`,
`MICROSCOPIC DESCRIPTION`, `COMMENT`. The first lines before any heading are the header (title, patient,
date, ordering clinician).

## Cases

- `case-A`: training week. The team reviews its cards; doctor edits become rules.
- `case-B`: the next week, run fresh. It must apply the rules learned on case A without being told.
- `case-J`: a small sample case like the one judges will hand over, with planted problems.
