# Frontpage research references: index

People-only reference for the team's pitch, the judges' questions and design work. Do not attach this base to a runtime agent. Frontpage extracts the interval the clinician wrote; it never sets or changes one from a guideline.

Sources: the reference table in docs/FRONTPAGE_BUILD_PLAN.md §15.3 (R1–R11, pushed 2026-12-09), the FHIR R4 resources the plan's data model maps to, and 23 extra sources found on 2026-12-09 (section "Extra sources" below). Every URL was fetched on 2026-12-09 without JavaScript, the way the Sim Website connector reads pages. Quotes were matched exactly against the text each source returned: the HTML, the NCBI abstract or the PDF text.

## How each source is stored

| ID | Source | In this base as | Use |
| :- | :- | :- | :- |
| R1 | Rad AI Continuity product page (radai.com/continuity) | Website connector | Competitor contrast |
| R2 | Rad AI FAQ (radai.com/faq) | Website connector | Competitor contrast |
| R3 | Eon platform page (eonhealth.com/platform) | Website connector (thin marketing page) | Competitor contrast |
| R4 | Eon care management services (eonhealth.com/solutions/services) | Website connector (thin) | Competitor contrast |
| R5 | Eon incidental findings management (eonhealth.com/solutions/end-to-end-management-for-incidental-findings) | Website connector (thin) | Competitor contrast |
| R6 | Rad AI Trust Center (trust.radai.com) | Not stored: the page needs JavaScript and the server returns an empty shell. Save it as a PDF from a browser and upload it if needed | Security claims |
| R7 | HL7 FHIR R4 Workflow (hl7.org/fhir/R4/workflow.html) | Website connector | Data model |
| R8 | HHS guidance on HIPAA and cloud computing | Not stored: hhs.gov returns 403 "Access Denied" to automated clients. Save it from a browser and upload it if needed | Privacy |
| R9 | FDA Clinical Decision Support Software guidance, January 2026 | Website connector (landing page) plus the full guidance PDF (fda.gov/media/109618/download) uploaded | Regulatory |
| R10 | Callen et al. 2012, ambulatory test-result follow-up review | Abstract document, fetched through NCBI E-utilities. PubMed shows crawlers a cookie wall and PMC a reCAPTCHA check, so neither page can be synced. Full text: pmc.ncbi.nlm.nih.gov/articles/PMC3445672/ | Problem evidence |
| R11 | Callen et al. 2011, missed results for hospitalised patients | Abstract document, fetched through NCBI E-utilities (same reason as R10). Full text: pmc.ncbi.nlm.nih.gov/articles/PMC3038104/ | Problem evidence |
| F1–F5 | FHIR R4 ServiceRequest, Task, Appointment, DiagnosticReport, CommunicationRequest | Website connector each | Data model |

## Problem evidence

**R10.** Callen JL et al. "Failure to follow-up test results for ambulatory patients: a systematic review." J Gen Intern Med 2012;27(10):1334-48. doi:10.1007/s11606-011-1949-5.
- "Nineteen studies met the inclusion criteria and reported wide variation in the extent of tests not followed-up: 6.8% (79/1163) to 62% (125/202) for laboratory tests; 1.0% (4/395) to 35.7% (45/126) for radiology."
- "There were few guidelines regarding responsibility for patient notification and follow-up."

**R11.** Callen J et al. "The safety implications of missed test results for hospitalised patients: a systematic review." BMJ Qual Saf 2011;20(2):194-9. doi:10.1136/bmjqs.2010.044339.
- "A lack of follow-up of test results for inpatients ranged from 20.04% to 61.6% and for patients treated in the emergency department ranged from 1.0% to 75% when calculated as a proportion of tests."
- "Two areas where problems were particularly evident were: critical test results and results for patients moving across healthcare settings."

Takeaway: missed follow-up is common and well documented, and nobody clearly owns notification. That ownership gap is what Frontpage closes.

## Competitors (contrast only)

R1, R2, R3 and R5 describe setting due dates and care plans from guidelines. That is exactly what Frontpage's design forbids. Use these pages to explain the difference, never as a pattern for agent behaviour.

**R1. Rad AI Continuity** ("Rad AI Continuity | Automated Patient Follow-Up", Rad AI, Inc.)
- "Advanced AI automatically identifies and extracts imaging follow-up recommendations directly from radiology reports — then surfaces them in customizable worklists, so navigators can easily filter, prioritize and take action."
- "Set the follow-up date based on the radiologist’s recommended timeframe and categorized consensus guidelines"
- "Real-time status updates triggered by HL7 events"

**R2. Rad AI FAQ** ("FAQ | Rad AI")
- "Radiologists still determine whether follow-up is needed and document recommendations in the report, and navigators and providers still decide how best to act on those recommendations."
- "integrates with your existing EHR and radiology information system using standard interfaces (such as HL7 results, orders, and ADT messages)"

**R3. Eon platform** ("Platform | Eon")
- "Eon’s Intelligent Care Plans ensure that every patient receives an evidence-based next step, tailored to the true risk of their finding."
- "They had out-of-the-box FHIR, seamless InBasket and MyChart integration, and minimal lift for our staff."

**R4. Eon care management services** ("Care Management Services | Eon")
- "Identification is just the start. Getting patients into care takes work—validating findings, activating care plans, sending letters, calling patients, following up when they don't respond."
- "Find out how UC Health increased the number of patient exams reviewed from 40% to 99% and reduced the time to next step per patient from 34 to just 5 days." (vendor-reported figure, not ours)

**R5. Eon incidental findings** ("Liver, Thyroid & Kidney Solutions | Eon")
- "Eon's clinical AI engines are designed to ensure risk and guideline-driven follow-up to the right next step, whenever patients need it."
- "Eon standardizes your LI-RADS tracking to keep these patients safely monitored over time, while automatically routing truly actionable cases directly to HPB specialists for intervention."

Takeaway: incumbents extract recommendations, track them and integrate through HL7 or FHIR. Frontpage's difference is the unattended administrative loop, a verify step, and learning that is limited to typed operational rules, with no guideline-driven timing.

## Regulatory and privacy

**R9.** "Clinical Decision Support Software Guidance for Industry and Food and Drug Administration Staff", January 2026 (FDA CDRH/CBER/CDER, final guidance, docket FDA-2017-D-6569; landing page current as of 01/29/2026). The full text is the uploaded PDF.
- "This guidance clarifies FDA’s thinking on the types of clinical decision support (CDS) software functions that are excluded from the definition of device by the criteria in section 520(o)(1)(E) of the FD&C Act"
- "FDA’s existing digital health policies continue to apply to software functions that meet the definition of a device"

Takeaway: keep Frontpage administrative, meaning it extracts what the clinician wrote, routes, books and tracks. Setting intervals or urgency would move it toward device territory. Human approval alone does not make a product exempt (build plan §15.2).

**R8.** HHS Office for Civil Rights, "Guidance on HIPAA & Cloud Computing" (2016). Not stored: hhs.gov blocks automated clients. The build plan's point stands: real PHI needs business associate agreements with every service provider involved. The hackathon uses no real PHI.

## Data model (HL7 FHIR R4, v4.0.1)

**R7. Workflow**
- "Requests are resources that represent the proposal, plan or order for an activity to occur."
- "events and requests can point to the proposals, plans or orders they are based on"
- "As well, the existence of a "Request" instance doesn't necessarily imply that fulfillment will be requested immediately - or even ever."

**F1. ServiceRequest** (maps to `orders`): "ServiceRequest is a record of a request for a procedure or diagnostic or other service to be planned, proposed, or performed, as distinguished by the ServiceRequest.intent field value, with or on a patient."

**F2. Task** (maps to case work items and the navigation task): "A task resource describes an activity that can be performed and tracks the state of completion of that activity."

**F3. Appointment** (maps to `appointments`): "Appointment resources are used to provide information about a planned meeting that may be in the future or past."

**F4. DiagnosticReport** (maps to `reports` and `results`): "Laboratory reports, pathology reports, and imaging reports should be represented using the DiagnosticReport resource."

**F5. CommunicationRequest** (maps to drafted patient or care-team messages): "This resource is a record of a request for a communication to be performed."

Takeaway: R7's point that a Request does not imply fulfilment is the standards version of Frontpage's rule that "an existing order is not a completed follow-up."

## Extra sources (found and checked 2026-12-09)

PubMed and PMC show crawlers a cookie wall or a reCAPTCHA check, so papers are stored as abstract documents fetched through NCBI E-utilities, each linking to its full text. PDFs are uploaded as files. IDs: A problem evidence, B communication, C accreditation and measures, D NLP and LLM methods, E reviewer-only clinical reference, W web pages.

| ID | Source | Stored as | Use |
| :- | :- | :- | :- |
| A1 | Mabotuwana et al., "Determining Adherence to Follow-up Imaging Recommendations", J Am Coll Radiol 2018 | Abstract | Problem evidence |
| A2 | Blagev et al., "Follow-up of incidental pulmonary nodules and the radiology report", J Am Coll Radiol 2014 | Abstract | Problem evidence, Finder design |
| A3 | Roy et al., "Patient safety concerns arising from test results that return after hospital discharge", Ann Intern Med 2005 | Abstract | Problem evidence |
| A4 | Kwan et al., "Follow Up of Incidental High-Risk Pulmonary Nodules on Computed Tomography Pulmonary Angiography at Care Transitions", J Hosp Med 2019 | Abstract | Problem evidence |
| A5 | "Tying up loose ends: discharging patients with unresolved medical issues", Arch Intern Med 2007 | Abstract | Problem evidence |
| B1 | ACR Practice Parameter for Communication of Diagnostic Imaging Findings, revised 2025 | PDF | Communication standard |
| B2 | Larson et al., "Actionable findings and the role of IT support: report of the ACR Actionable Reporting Work Group", J Am Coll Radiol 2014 | Abstract | Design |
| B3 | Harvey et al., "Correlation of the Strength of Recommendations for Additional Imaging to Adherence Rate and Diagnostic Yield", J Am Coll Radiol 2015 | Abstract | Design |
| B4 | Mabotuwana et al., "Improving Quality of Follow-Up Imaging Recommendations in Radiology", AMIA Annu Symp Proc 2017 | Abstract | Design |
| C1 | The Joint Commission, National Performance Goals effective January 2026, Hospital program | PDF | Accreditation |
| C2 | The Joint Commission, Quick Safety 52: closed-loop communication of test results, 2019 | PDF | Accreditation |
| C3 | ONC SAFER Guide 8: Test Results Reporting and Follow-Up, 2025 | PDF | Accreditation |
| C4 | Kadom et al., "Novel Quality Measure Set: Closing the Completion Loop on Radiology Follow-up Recommendations for Noncritical Actionable Incidental Findings", J Am Coll Radiol 2022 | Abstract | Metrics |
| D1 | Steinkamp et al., "Automatic Fully-Contextualized Recommendation Extraction from Radiology Reports", J Digit Imaging 2021 | Abstract | Design |
| D2 | Woo et al., "Evaluation of GPT-4 ability to identify and generate patient instructions for actionable incidental radiology findings", JAMIA 2024 | Abstract | Design (guardrail) |
| D3 | Frank et al., LLM extraction of actionable details from recommendations for additional imaging in abdominopelvic CT reports, Abdom Radiol 2026 | Abstract | Design |
| D4 | Lau et al., "Extraction and Analysis of Clinically Important Follow-up Recommendations in a Large Radiology Dataset", AMIA Jt Summits 2020 | Abstract | Design |
| D5 | Yetisgen-Yildiz et al., "A text processing pipeline to extract recommendations from radiology reports", J Biomed Inform 2013 | Abstract | Design |
| D6 | Dutta et al., NLP detection of radiologists' recommendations for incidental findings, Ann Emerg Med 2013 | Abstract | Problem evidence |
| E1 | MacMahon et al., Fleischner Society 2017 guidelines for incidental pulmonary nodules, Radiology 2017 | Abstract | REVIEWER-ONLY |
| W1 | AHRQ PSNet primer, "Readmissions and Adverse Events After Discharge" | Website connector | Problem evidence |
| W2 | arXiv 2511.11867 (2025), matching recommendations to completed exams | Website connector | Design |
| W3 | CLIP, ACL 2021 (action items in discharge notes) | Website connector | Design |

Not stored: the ACR Incidental Findings page (its white-paper list needs JavaScript) and the ACR Lung-RADS page and table (reviewer-only; read a category the report states, never derive management from it). pubs.rsna.org, jacr.org and academic.oup.com return 403 to automated readers.

Corrections to common citations: for hospitals, the Joint Commission goal on reporting critical results is NPG.01.02.01 from January 2026 (formerly NPSG.02.03.01). The ACR communication practice parameter was revised in 2025. Yetisgen-Yildiz et al. 2013 is in J Biomed Inform, not JAMIA.

### Pitch numbers

- A1: "At least one recommendation for follow-up imaging was present in 10.6% of radiology reports." "Overall, the follow-up imaging adherence rate was 58.14%."
- A2: Follow-up "decreased significantly when the nodules were mentioned in the findings section only (0% [0 of 12])".
- A3: "A total of 1095 patients (41%) had 2033 test results return after discharge."
- A4: "Of these 65 patients, 35 (53.8%) did not receive repeat imaging within the recommended time frame." "Explicit mention that follow-up was required in the discharge summary" was associated with timely follow-up imaging.
- A5: "Of recommended workups, 35.9% were not completed."
- D6: "51% (95% CI 43% to 59%) of discharge instructions failed to note those findings."

### Design rules the sources support

- Read Findings as well as Impression (A2).
- Mark wording as conditional or absolute and track both. "Patients with absolute recommendations were significantly more likely to undergo follow-up chest CT within 90 days than patients with conditional recommendations" (B3).
- "Not stated" is a valid interval. "follow-up interval was not mentioned in 79.4% of reports" (B4). In D3 only 14.4% of recommendations for additional imaging named a time frame: "time frame (31/215, 14.4%)".
- Extract the full context: "conditionality, strength, and negation" (D1).
- Check every field against an exact span. For GPT-4, "2.8% of cases included generated text about recommendations that were inferred without specific reference" (D2).
- Record an urgency category only when the report states one. The ACR work group's categories mean "communication and clinical decision within minutes (category 1), hours (category 2), or days (category 3)" (B2).
- A guideline gives ranges, not dates: "recommended follow-up intervals are now given as a range rather than as a precise time period" (E1, reviewer-only).

### Accreditation and closing the loop

- C1, NPG.01.02.01: "The hospital reports critical results of tests and diagnostic procedures on a timely basis." It covers critical results only.
- C2: closed-loop communication means every result is "sent, received, acknowledged, and acted upon without failure". "Forward or escalate to an alternate responsible provider any abnormal test result that remains unacknowledged after a pre-specified time period."
- C3: the EHR should "track the status of all test-related orders" and written policies should give unambiguous responsibility for follow-up.
- B1: "Follow-up or additional diagnostic studies to clarify or confirm the impression should be suggested when appropriate." Electronic communication is acceptable when it can "provide documentation of receipt to demonstrate that the communication has been delivered and acknowledged".
- C4: "A suite of nine measures were developed" for closing the loop on noncritical actionable incidental findings.
