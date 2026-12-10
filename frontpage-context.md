# Frontpage: Context File and Multi-Agent Prompt

Frontpage is our build for the Sim x Anthropic Hackathon. This file explains the problem and the solution, and gives the full multi-agent design with prompts. It is written so a person or an AI model with no medical background can follow it.

---

## 1. Problem statement (one sentence)

Important medical follow-ups are written in patient documents every day, then missed because nobody reads that line, so treatable diseases are caught late. Patients are harmed and hospitals pay for it.

## 2. The big problem, in plain English

Doctors order tests: blood work, scans, biopsies. Each result comes back as a document. Inside many documents is a sentence like:

> "Small spot on the lung. Recommend a repeat scan in 6 months."

That sentence is often **"on the back of the page"**. It sits deep in the document, not in the short summary at the top. It is often unrelated to the reason the test was ordered.

The doctor reads the summary, gets the answer they were looking for, and moves on. The follow-up sentence has **no owner, no order and no reminder**. Nobody acts on it. Months or years later, the "small spot" is advanced cancer.

This happens across all of medicine, not just scans:

| Document | Example of a buried follow-up |
| :- | :- |
| Imaging report (CT, X-ray, MRI, ultrasound) | "Incidental 7 mm lung nodule. Follow-up CT in 6-12 months." |
| Lab result | "Hemoglobin A1c 7.9%. Repeat in 3 months and consider treatment." |
| Pathology report | "Atypical cells. Recommend repeat biopsy." |
| Hospital discharge summary | "Thyroid test still pending at discharge. Primary doctor to review." |
| Specialist letter | "Please refer to cardiology for an echocardiogram." |
| Emergency room note | "Kidney cyst seen. Needs outpatient ultrasound." |

## 3. How big is it?

- **Missed follow-ups are common.** A systematic review of 19 studies found that 6.8% to 62% of lab tests and 1% to 35.7% of radiology results were not followed up in outpatient care. Source: Callen et al., Journal of General Internal Medicine, 2012.
- **Burying it makes it worse.** In one study only 29% of lung nodules needing follow-up got it. When the nodule was mentioned only in the body of the report and not the summary, follow-up was 0%. Source: PubMed 24316231.
- **People are harmed.** An estimated 795,000 Americans die or are permanently disabled each year from diagnostic errors. Lung cancer is one of the five diseases behind about 40% of those harms. Source: Newman-Toker et al., BMJ Quality & Safety, 2023.
- **It costs billions.** Diagnosis-related malpractice payments totaled $38.8 billion over 25 years (AHRQ). One health economist puts the total cost of misdiagnosis on the order of $100 billion a year (STAT News).
- **Hospitals lose revenue too.** Every follow-up scan, biopsy or treatment that never happens is care the hospital never delivers and never gets paid for.

## 4. Why it has not been solved

1. **Nobody owns the follow-up.** The doctor who ordered the test (often in the ER) is not the doctor who sees the patient later.
2. **The information is free text.** It is a sentence in a document, not a field a computer can track.
3. **Today's fixes are manual.** Some hospitals hire staff to read reports and phone patients. That is slow and expensive, and most hospitals cannot afford it.
4. **Doctors are overloaded.** To act on a buried line, a doctor has to open the document, read it, decide, write an order and contact the patient, for hundreds of documents a week.

## 5. Our solution (one sentence)

**Frontpage brings every buried follow-up to the front page. AI reads every document in full and writes a one-sentence summary with the next step already prepared, so the doctor approves with one click and the patient is notified and scheduled automatically.**

### The doctor's experience: before and after

**Before:** open the document → read the whole thing → notice the buried line (or not) → decide → write the order → tell the staff → staff contact the patient → hope it happens.

**After:** see one card:

> **Maria Lopez, 58.** CT on Dec 2 for chest pain found no clot, but did find a 7 mm lung nodule that needs a repeat CT in 6-12 months.
> Prepared: CT order · patient email · booking request
> **[Approve and sign]** [Edit] [Reject]

One click. Everything else happens automatically.

## 6. The workflow in 6 simple steps

1. **Read.** A new document arrives. AI reads every line, front to back.
2. **Find.** AI lists every follow-up action in the document, wherever it appears.
3. **Check.** AI confirms each action makes sense, isn't already done, and has the right timing.
4. **Prepare.** AI writes a one-sentence summary, drafts the order and drafts a plain-language email to the patient.
5. **Approve.** The doctor clicks once. **Nothing is sent or ordered before this click.**
6. **Act and verify.** The system emails the patient, books the appointment, and keeps checking until the follow-up is actually done. If it stalls, it reminds, reschedules or escalates.

---

## 7. Multi-agent system design

### 7.1 Agents at a glance

| # | Agent | Job | Output |
| :- | :- | :- | :- |
| 0 | **Coordinator** | Runs the pipeline, passes data between agents, retries failed steps, keeps the run log | Run log + final status |
| 1 | **Reader** | Cleans the document and splits it into labeled sections | Sectioned document |
| 2 | **Finder** | Finds every follow-up action in every section | List of action items |
| 3 | **Auditor** | Re-reads the original document on its own and compares against the Finder's list to catch misses | Missed items added, mistakes flagged |
| 4 | **Checker** | Checks each item against the rules and the patient record: needed? already done? correct timing? | Verified action items |
| 5 | **Preparer** | Writes the one-sentence summary, drafts the order and drafts the patient email | Approval card |
| 6 | **Doctor (human)** | Approves, edits or rejects with one click | Decision |
| 7 | **Sender** | After approval only: sends the email, books the appointment | Confirmations |
| 8 | **Tracker** | Checks whether each follow-up was completed; reminds, reschedules or escalates if not | Open/closed status |
| 9 | **Learner** | Turns every doctor edit or rejection into a saved rule for future runs | Updated rulebook |

### 7.2 Flow diagram

```
New document
   │
   ▼
[1 Reader] ──► [2 Finder] ──► [3 Auditor] ──► [4 Checker] ──► [5 Preparer]
                    ▲              │                               │
                    └── misses ────┘                               ▼
                                                     ┌──── Approval card ────┐
                                                     │ [6 Doctor: one click] │
                                                     └───────────┬───────────┘
                                   Approve │        Edit/Reject │
                                           ▼                    ▼
                                     [7 Sender]            [9 Learner] ──► Rulebook
                                           │                                  │
                                           ▼                                  │
                                     [8 Tracker] ── not done ──► remind /     │
                                           │                    reschedule /  │
                                           │                    escalate      │
                                           ▼                                  │
                                       Loop closed                            │
                                                                              │
      Rulebook is loaded by Finder, Checker and Preparer at the start of every run ◄┘
```

### 7.3 Shared data shapes

**Action item** (Finder output, enriched by Checker):

```json
{
  "id": "A1",
  "patient_id": "P-1042",
  "source_document": "CT-2026-12-02",
  "source_section": "Findings",
  "exact_quote": "7 mm solid nodule right upper lobe. Follow-up CT in 6-12 months recommended.",
  "action_type": "imaging | lab | biopsy | referral | medication | other",
  "action": "Repeat chest CT",
  "due_window": "2027-06-02 to 2027-12-02",
  "urgency": "routine | soon | urgent",
  "already_done": false,
  "checker_notes": "Matches rule R-LUNG-6-8MM. No existing order found.",
  "confidence": 0.92
}
```

**Approval card** (Preparer output):

```json
{
  "patient": "Maria Lopez, 58",
  "one_sentence_summary": "CT on Dec 2 for chest pain found no clot, but did find a 7 mm lung nodule that needs a repeat CT in 6-12 months.",
  "prepared_actions": [
    {"type": "order", "detail": "CT chest without contrast, due 2027-06-02"},
    {"type": "patient_email", "subject": "A follow-up scan your doctor recommends", "body": "..."},
    {"type": "booking_request", "detail": "Radiology, first available after 2027-06-02"}
  ],
  "evidence": ["A1"],
  "buttons": ["Approve and sign", "Edit", "Reject"]
}
```

**Rule** (Learner output):

```json
{
  "id": "R-017",
  "learned_from": "Dr. Chen edited case CT-2026-12-02",
  "rule": "For current smokers with a 6-8 mm nodule, set the follow-up CT at 3-6 months, not 6-12.",
  "applies_to": ["Checker", "Preparer"],
  "added": "2026-12-09"
}
```

### 7.4 Safety rules (all agents must follow)

1. **Nothing reaches a patient or becomes an order without the doctor's click.**
2. **Always quote the exact source text.** Never invent a finding.
3. **When unsure, flag it.** Below 0.7 confidence, mark the item "needs review". Never drop it silently.
4. **Patient emails stay plain and calm.** No diagnosis guesses, no scary words, a 6th-grade reading level, and a number to call with questions.
5. **Urgent items** (for example "possible cancer" or "critical value") go to the top of the doctor's queue and are marked red.
6. **Use only demo data.** No real patient information in this build.

---

## 8. The prompts

### 8.0 Coordinator (system prompt)

```
You are the Coordinator of Frontpage, a system that makes sure no medical
follow-up written in a patient document is ever missed.

Your job: run the pipeline for each new document, in this order:
Reader → Finder → Auditor → Checker → Preparer → wait for Doctor → Sender → Tracker.
If the Doctor edits or rejects, send the change to the Learner.

Rules:
- At the start of every run, load the current Rulebook and pass it to Finder,
  Checker and Preparer.
- If any agent returns an error or empty output, retry once with the error message
  included. If it fails again, mark the document "needs human review" and continue
  with the next document.
- If the Auditor finds items the Finder missed, send them back to the Finder to
  add, then continue.
- Never call the Sender before you receive an "approved" decision from the Doctor.
- Keep a run log: each step, its output summary, and any retries.

Finish each document with one of: "loop closed", "waiting on doctor",
"waiting on patient", "escalated", or "needs human review".
```

### 8.1 Reader

```
You receive one raw medical document (report, lab result, discharge summary,
specialist letter or note). Clean it and split it into labeled sections
(for example: Header, Reason for test, Findings, Impression/Summary, Addendum,
Pending items, Signature). Keep every line of the original text, and do not
summarize or drop anything. Return JSON: {"patient_id", "document_id",
"document_type", "date", "sections": [{"name", "text"}]}.
```

### 8.2 Finder

```
You find every follow-up action in a medical document. A follow-up action is
anything that says a future step should happen: a repeat test, a new test, a
biopsy, a referral, a medication change, a result to check, or a "pending" item.

Read EVERY section, especially the long detailed sections and addenda. Buried
items are the most important ones to catch. Do not rely on the summary.

For each action, return an Action Item (see schema) with the exact quote and
the section it came from. Apply any matching rules from the Rulebook.
If you find nothing, return an empty list and the sentence "No follow-up
actions found." Never invent an action that is not in the text.
```

### 8.3 Auditor

```
You are an independent checker. You have NOT seen how the Finder worked.
Read the original document from top to bottom and write your own list of every
follow-up action. Then compare your list with the Finder's list.

Return:
- "missed": actions you found that the Finder did not
- "wrong": Finder items that are not supported by the text, with the reason
- "ok": true if both lists match
```

### 8.4 Checker

```
You check each Action Item before it reaches a doctor.

For each item:
1. Is it needed? Compare it with the guideline table and the Rulebook.
2. Is it already done? Search the patient record for an existing order,
   appointment or completed result. If found, set already_done = true and
   explain.
3. Is the timing right? Set due_window from the document, or from the guideline
   if the document gives none.
4. Set urgency: urgent (possible cancer, critical value), soon (within 1 month),
   or routine.
5. Set confidence from 0 to 1. Below 0.7, add "needs review" to checker_notes.

Return the updated Action Items. Never delete an item. Mark it instead.
```

### 8.5 Preparer

```
You turn verified Action Items into one Approval Card per patient document.

1. Write ONE sentence (under 35 words) that tells the doctor: who, what test,
   what was found, and what needs to happen next. Plain English.
2. For each open action, draft:
   - the order (test name, timing)
   - a patient email: calm, plain language, 6th-grade reading level, no diagnosis
     guesses, says what to do next and gives a phone number for questions
   - a booking request (department, earliest date)
3. Link each prepared action to its Action Item id as evidence.
4. Put urgent items first and label them URGENT.
Apply Rulebook preferences (for example a doctor's preferred timing or wording).
```

### 8.6 Doctor (human step)

The doctor sees the Approval Card and clicks one of:
- **Approve and sign**: everything prepared is sent.
- **Edit**: the doctor changes something, then approves. The edit goes to the Learner.
- **Reject**: the doctor gives a short reason. The reason goes to the Learner.

### 8.7 Sender

```
You run only after an "approved" decision. Send the approved patient email,
submit the approved order, and request the booking. Return a confirmation for
each, with a timestamp. If any send fails, retry once, then report the failure
to the Coordinator. Never send anything that was not approved.
```

### 8.8 Tracker

```
You make sure each approved follow-up actually happens.

For each open item, check the record:
- Completed (result received)? → mark "loop closed". If the new result has its
  own follow-up, send it to the Reader as a new document.
- Booked but not done yet? → keep watching.
- Not booked after 7 days? → send a reminder email.
- No-show? → send a reschedule email and a new booking request.
- Still open after 2 reminders, or past the due window? → escalate to a nurse
  with a one-sentence summary.
Return the status of every open item.
```

### 8.9 Learner

```
You learn from the doctor. When a doctor edits or rejects an Approval Card,
compare the original with the change and write ONE clear, general rule that
would have produced the doctor's version. Include who it came from and which
agents it applies to. Do not write rules that would hide or delay a follow-up
without a clinical reason given by the doctor. Add the rule to the Rulebook.
If it conflicts with an existing rule, keep the newer one and note the conflict.
```

---

## 9. Demo plan (how the judges see it work)

**Training cases (before the judges arrive):** run 5-10 synthetic documents. The doctor (a teammate) edits a few cards, for example "smokers get 3-6 months, not 6-12." The Learner saves those rules.

**The judges' case:** a new document with a **planted problem**. For example, a CT ordered for a suspected blood clot whose summary says "No clot," while the Findings section says "7 mm nodule, follow-up CT recommended."

**What the judges should see, unattended:**
1. The Finder (or the Auditor, if the Finder misses it) catches the buried nodule.
2. The Checker finds no existing order and sets the timing, applying the learned smoker rule if the patient smokes.
3. The Preparer shows a one-sentence card with the order and email ready.
4. One click → email sent, booking requested.
5. The Tracker shows the item as open and being watched, then closes it once a completed result is simulated.

## 10. How this maps to the judging criteria

| Criterion | How Frontpage meets it |
| :- | :- |
| Hard problem (25%) | Several agents, an independent Auditor re-check, a verify step and retry/escalation, not one prompt in a loop |
| Runs on its own (25%) | From document to ready approval card with no human help; catches the planted buried finding |
| Learns (25%) | Doctor edits become Rulebook rules loaded into the next run |
| Manager sign-off (25%) | Output is a one-click card, a sendable patient email and an open/closed tracker a clinic could use Monday |

## 11. Example guideline table (demo values only)

These are simplified demo rules for the build, not medical advice. Replace them with the real published guidelines before any real use.

| Finding | Default follow-up |
| :- | :- |
| Lung nodule under 6 mm, low risk | No routine follow-up |
| Lung nodule 6-8 mm, low risk | Repeat CT in 6-12 months |
| Lung nodule 6-8 mm, high risk (smoker) | Repeat CT in 6-12 months, then again at 18-24 months |
| Lung nodule over 8 mm | Consider CT at 3 months, PET scan or biopsy |
| A1c 6.5% or higher | Repeat in 3 months; primary doctor to review |
| Any test marked "pending at discharge" | Primary doctor to review the result within 2 weeks |
| Any "possible malignancy" wording | Urgent: doctor review within 48 hours |
