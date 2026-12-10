# Frontpage demo voice-over (3:00)

Read live over the silent recording, at about 140 words per minute. Numbers match the screen. All patient data is synthetic.

## 0:00-0:35 Five slides (`docs/demo/slides/`, 7 seconds each)

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 0:00 | Slide 1: "Frontpage" | A | This is Frontpage. It brings every follow-up buried in a test report to the doctor's front page. | Hard problem |
| 0:07 | Slide 2: the buried sentence | A | The impression says: no stone. Twelve lines away, the findings recommend a urology referral for a kidney mass. | Hard problem |
| 0:14 | Slide 3: "Nobody owns the buried line" | B | Doctors read the impression. The buried line has no owner, so the referral may never happen. | Manager would sign off |
| 0:21 | Slide 4: five steps | B | Frontpage reads every report twice, proves every quote in code, checks existing orders, and prepares one card. | Runs on its own |
| 0:28 | Slide 5: "Claude reads. Code proves. A doctor decides." | C | Claude reads, code proves, a doctor decides. Eight workflows run in Sim, and nothing is sent before approval. | Manager would sign off |

## 0:35-1:25 Inbox

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 0:35 | Open Linh Pham, 56 (urgent) | C | Linh Pham, fifty-six. A CT for flank pain found a three point one centimeter left renal mass, and the impression never mentions it. | Hard problem |
| 0:46 | "Next step" line | C | The next step is already written: urgent urology referral by December twenty-second, found in the Findings, not in the summary. | Manager would sign off |
| 0:53 | Report, sentence highlighted, page map | C | The original report, sentence highlighted. The page map shows it was twelve lines away from the summary. | Hard problem |
| 1:01 | "How it was checked" tab | C | Two Claude agents read it separately; the second never sees the first one's answer. Code confirmed the quote word for word and set the due date. | Runs on its own |
| 1:13 | Add label "Second opinion" | C | The doctor can label it, like email. | Manager would sign off |
| 1:21 | Click Approve | C | One click approves it. Nothing is sent until the doctor approves. | Manager would sign off |

## 1:25-2:20 How it works

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 1:25 | When it runs | A | Nobody has to start it. It runs when a report is uploaded, on a schedule, and a monitor checks every five minutes for anything overdue. | Runs on its own |
| 1:37 | General Manager, managers, workers | A | A General Manager leads five managers and twenty-one workers: eight Claude agents and thirteen code steps, each marked live in Sim or planned. | Hard problem |
| 2:00 | "Inside one report", Play | A | Inside one report: load past lessons. The Finder and the Auditor read it separately. Code checks every quote; a failed quote is repaired and checked again. Then the Writer drafts the card. | Runs on its own |
| 2:14 | "Why you can trust it" | A | Claude reads and writes. Code proves the quotes, sets the dates and never orders anything twice. A report that fails is flagged instead of stopping the run. | Manager would sign off |

## 2:20-2:35 What it learned

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 2:20 | The doctor's words | B | A doctor edited a card: "She smokes. Bring the scan forward to three to six months." | Learns |
| 2:27 | Lesson used on later reports | B | That became a lesson. Later reports applied it unprompted, and each card names the lessons it used. | Learns |

## 2:35-2:50 Sim workflows

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 2:35 | 8 deployed Frontpage workflows | C | Built on Sim with Claude: eight Frontpage workflows, deployed in our workspace. | Runs on its own |
| 2:41 | Same card | C | The Action Manager books only after approval. The Legal Researcher writes questions for a compliance lead, never rulings. | Manager would sign off |

## 2:50-3:00 Closing card

| Time | On screen | Speaker | Line | Criterion |
| :- | :- | :- | :- | :- |
| 2:50 | Closing card | A | Frontpage reads every report in full, so the follow-up in the findings reaches the doctor. All patient data here is synthetic. | Manager would sign off |

## If you have 10 more seconds

Speaker C, after the closing line:
1. The Action Manager retries past a taken slot, reads the booking back and never books twice. (Runs on its own)
2. Every day the Improvement Scorer rates each run as better, worse or unchanged. (Learns)
