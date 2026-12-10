// Builds src/data/fixtures.ts from the compact specs below. Usage: node scripts/build-fixtures.mjs
// All people, reports and numbers are invented sample data.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("../src/data/fixtures.ts", import.meta.url));
const PHONE = "(555) 010-0142";
const SUMMARY_SECTIONS = new Set(["IMPRESSION", "INTERPRETATION", "DIAGNOSIS", "DISCHARGE PLAN", "RECOMMENDATIONS", "PLAN"]);
const SUMMARY_NAME = {
  imaging: "IMPRESSION",
  lab: "INTERPRETATION",
  pathology: "DIAGNOSIS",
  discharge: "DISCHARGE PLAN",
  specialist_letter: "RECOMMENDATIONS",
  ed_note: "IMPRESSION",
};
const HEADINGS = new Set([
  "CLINICAL HISTORY", "TECHNIQUE", "COMPARISON", "FINDINGS", "IMPRESSION", "ADDENDUM", "RESULTS",
  "INTERPRETATION", "HOSPITAL COURSE", "PENDING AT DISCHARGE", "DISCHARGE PLAN", "ASSESSMENT", "PLAN",
  "RECOMMENDATIONS", "DIAGNOSIS", "MICROSCOPIC DESCRIPTION", "COMMENT",
]);

// ---------- date helpers (calendar months, clamped to month end) ----------
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
function addInterval(date, n, unit) {
  const [y, m, d] = date.split("-").map(Number);
  if (unit === "days" || unit === "weeks") {
    const t = new Date(Date.UTC(y, m - 1, d));
    t.setUTCDate(t.getUTCDate() + n * (unit === "weeks" ? 7 : 1));
    return ymd(t);
  }
  const months = unit === "years" ? n * 12 : n;
  const total = m - 1 + months;
  const ty = y + Math.floor(total / 12);
  const tm = total % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return ymd(new Date(Date.UTC(ty, tm, Math.min(d, last))));
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthYear = (s) => `${MONTHS[Number(s.slice(5, 7)) - 1]} ${s.slice(0, 4)}`;

// ---------- patients ----------
const PCP = { C: "Dr. Chen", O: "Dr. Okafor", A: "Dr. Alvarez", N: "Dr. Nakamura" };
const patients = [
  ["Maria Lopez", 58, "F", 1, "C"], ["James Whitaker", 67, "M", 0, "O"], ["Aiko Tanaka", 45, "F", 0, "N"],
  ["Darnell Brooks", 61, "M", 1, "A"], ["Priya Raman", 52, "F", 0, "C"], ["Tomasz Nowak", 74, "M", 0, "O"],
  ["Grace Adeyemi", 39, "F", 0, "A"], ["Robert Haines", 82, "M", 0, "N"], ["Linh Pham", 56, "F", 1, "C"],
  ["Samuel Ortiz", 48, "M", 0, "O"], ["Helen Marsh", 71, "F", 0, "A"], ["Kwame Mensah", 64, "M", 1, "N"],
  ["Sofia Rossi", 34, "F", 0, "C"], ["Walter Kim", 79, "M", 0, "O"], ["Fatima Haddad", 60, "F", 0, "A"],
  ["Eli Goldberg", 53, "M", 1, "N"], ["Rosa Delgado", 68, "F", 0, "C"], ["Arjun Mehta", 42, "M", 0, "O"],
  ["Nora Lindqvist", 86, "F", 0, "A"], ["Marcus Reed", 57, "M", 1, "N"], ["Mei Lin Zhou", 63, "F", 0, "C"],
  ["Oluwaseun Bello", 46, "M", 0, "O"], ["Ingrid Halvorsen", 77, "F", 0, "A"], ["Luis Herrera", 69, "M", 1, "N"],
  ["Amara Okoye", 37, "F", 0, "C"], ["Thomas Byrne", 72, "M", 1, "O"], ["Yuki Sato", 50, "F", 0, "A"],
  ["Daniel Ferreira", 65, "M", 0, "N"], ["Leila Karimi", 55, "F", 1, "C"], ["Frank Novak", 84, "M", 0, "O"],
].map(([name, age, sex, smoker, pcp], i) => ({
  patient_id: `P-${1001 + i}`, name, age, sex, smoker: Boolean(smoker), pcp: PCP[pcp],
}));
const P = Object.fromEntries(patients.map((p) => [p.patient_id, p]));

// ---------- existing orders ----------
const orders = [
  ["ORD-3001", "P-1002", "imaging", "CT angiography chest", "2026-11-30", "completed"],
  ["ORD-3002", "P-1012", "imaging", "Chest X-ray, 2 views", "2026-12-07", "completed"],
  ["ORD-3003", "P-1001", "imaging", "Low-dose CT lung cancer screening", "2025-10-21", "completed"],
  ["ORD-3004", "P-1008", "other", "Colonoscopy", "2024-03-12", "completed"],
  ["ORD-3005", "P-1016", "other", "Pulmonary function tests; booked for 2027-01-12", "2026-11-18", "scheduled"],
  ["ORD-3006", "P-1023", "imaging", "Transthoracic echocardiogram; booked for 2027-11-30 (ordered by Cardiology)", "2026-12-03", "scheduled"],
  ["ORD-3007", "P-1030", "referral", "Cardiology clinic visit; booked for 2026-12-14", "2026-12-04", "scheduled"],
  ["ORD-3101", "P-1005", "lab", "Hemoglobin A1c; booked for 2027-02-26", "2026-12-01", "scheduled"],
  ["ORD-3102", "P-1014", "referral", "Urology referral; booked for 2026-12-16", "2026-12-02", "scheduled"],
  ["ORD-3103", "P-1019", "referral", "Orthopedic clinic visit, wound check; booked for 2026-12-15", "2026-12-01", "scheduled"],
  ["ORD-3104", "P-1024", "imaging", "US abdomen limited (gallbladder); booked for 2027-06-14 (ordered by GI)", "2026-10-14", "scheduled"],
  ["ORD-3105", "P-1014", "imaging", "MRI prostate, multiparametric; booked for 2026-12-29 (ordered by Urology)", "2026-12-04", "scheduled"],
  ["ORD-3106", "P-1004", "lab", "Hemoglobin A1c; booked for 2027-03-08", "2026-11-20", "scheduled"],
  ["ORD-3107", "P-1010", "lab", "Fasting lipid panel; booked for 2027-01-25", "2026-12-08", "scheduled"],
  ["ORD-3108", "P-1011", "imaging", "CT abdomen, adrenal protocol; booked for 2027-03-15 (ordered by Endocrinology)", "2026-11-02", "scheduled"],
].map(([order_id, patient_id, order_type, description, ordered_date, status]) => ({
  order_id, patient_id, order_type, description, ordered_date, status,
}));
const ORD = Object.fromEntries(orders.map((o) => [o.order_id, o]));

// ---------- shared report blocks ----------
const CHEST_REST = [
  "Heart and vessels: Heart size is normal. No pericardial effusion. Thoracic aorta is normal in caliber.",
  "Pleura: No pleural effusion or pneumothorax.",
  "Mediastinum and hila: No lymphadenopathy by size criteria.",
  "Upper abdomen: The included liver, spleen and adrenal glands are unremarkable.",
  "Bones and soft tissues: Mild degenerative change of the thoracic spine. No suspicious osseous lesion.",
];
const ABD_REST = [
  "Liver: Normal size and attenuation. No focal lesion.",
  "Gallbladder and bile ducts: No gallstones. No biliary dilation.",
  "Pancreas: Normal. No duct dilation.",
  "Spleen: Normal size.",
  "Adrenal glands: Normal.",
  "Bladder: Partially distended, normal wall.",
  "Lymph nodes: No enlarged abdominal or pelvic lymph nodes.",
  "Vessels: Mild atherosclerotic calcification of the abdominal aorta without aneurysm.",
  "Bones: Mild lower lumbar degenerative change. No aggressive osseous lesion.",
];
const labFooter = [
  "Collected at the outpatient draw station and received in the laboratory within 1 hour.",
  "Specimen received in good condition. Testing performed at Valley Reference Laboratory (sample facility).",
  "Reference ranges are for adults and are method specific. Results released after technical review.",
].join("\n");
const CXR_TECH = "Upright frontal (PA) and lateral radiographs of the chest in full inspiration. Positioning and exposure are adequate.";
const CXR_EXTRA = ["Lines and tubes: None.", "Upper abdomen: Normal bowel gas pattern. No free air under the diaphragm.", "Soft tissues: Unremarkable."];

// ---------- documents and cards ----------
// Item fields: k (A1..), q quote, t action_type, a action, iv [from, to, unit] or [n, unit] or null,
// u urgency, by found_by, book, ind (indication), rule (rule id that changed timing), orig (report interval text),
// order + mode ("done" | "missed" | "rule3"), note (extra note).
// Card fields: st status, sum summary, test/finding/next (plain-language email parts), when (override),
// reassure, note (doctor_note), fail { kind, k, text } for an attempt-1 check that was repaired.

const A = [];
const B = [];
const J = [];

A.push({
  n: 1, p: "P-1002", type: "imaging", date: "2026-11-30", by: "Emergency Department", for: "Chest pain, rule out pulmonary embolism",
  title: "CT ANGIOGRAPHY CHEST WITH CONTRAST", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Acute pleuritic chest pain and tachycardia after a long flight. Evaluate for pulmonary embolism."],
    ["TECHNIQUE", "CT angiography of the chest in the pulmonary arterial phase after 80 mL iohexol 350 IV. Multiplanar reformats reviewed."],
    ["COMPARISON", "Chest radiograph from the same day."],
    ["FINDINGS", ["Pulmonary arteries: Well opacified to the subsegmental level without filling defect.", "Lungs: Mild dependent atelectasis at both bases. {{A1}}", ...CHEST_REST]],
    ["IMPRESSION", ["1. No pulmonary embolism.", "2. Mild bibasilar atelectasis."]],
  ],
  items: [{ k: "A1", q: "There is a 7 mm solid nodule in the right upper lobe (series 4, image 41). Follow-up CT chest in 6-12 months is recommended.", t: "imaging", a: "Repeat CT chest without contrast", iv: [6, 12, "months"], u: "routine", by: "both", book: "Radiology, CT chest", ind: "7 mm RUL nodule, nonsmoker" }],
  card: { st: "approved", sum: "James Whitaker's CT angiogram for chest pain showed no clot but found a 7 mm right upper lobe nodule; repeat CT chest in 6-12 months.", test: "chest scan", finding: "no blood clot, and a small spot in your lung", next: "have another chest scan" },
});
A.push({
  n: 2, p: "P-1003", type: "imaging", date: "2026-11-30", by: "Dr. Nakamura", for: "Palpable right neck nodule",
  title: "ULTRASOUND THYROID", reader: "Dr. P. Varga, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Palpable nodule in the right neck found on routine exam. No prior thyroid imaging."],
    ["TECHNIQUE", "Grayscale and color Doppler ultrasound of the thyroid gland and central neck."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Right lobe measures 5.1 x 1.8 x 1.7 cm. Left lobe measures 4.6 x 1.5 x 1.4 cm. Isthmus 3 mm.", "Parenchyma is mildly heterogeneous with normal vascularity.", "Nodule 1: Right lower pole, solid, hypoechoic, wider than tall, smooth margins, no echogenic foci. Size 1.8 x 1.4 x 1.2 cm. Points 4.", "Nodule 2: Left mid pole, spongiform, 0.6 cm. Points 0.", "No abnormal cervical lymph nodes in levels III, IV or VI."]],
    ["IMPRESSION", ["1. Right lower pole solid hypoechoic nodule measuring 1.8 cm, ACR TI-RADS 4.", "2. {{A1}}", "3. Small spongiform left nodule, TI-RADS 1. No follow-up needed for this nodule."]],
  ],
  items: [{ k: "A1", q: "Ultrasound-guided fine-needle aspiration of the right lower pole nodule is recommended within 4 weeks.", t: "biopsy", a: "Ultrasound-guided FNA, right thyroid nodule", iv: [0, 4, "weeks"], u: "soon", by: "both", book: "Interventional radiology, thyroid FNA", ind: "1.8 cm TI-RADS 4 nodule" }],
  card: { st: "approved", sum: "Aiko Tanaka's thyroid ultrasound found a 1.8 cm TI-RADS 4 nodule in the right lobe; ultrasound-guided needle biopsy within 4 weeks.", test: "thyroid ultrasound", finding: "a lump in your thyroid gland that needs a closer look", next: "have a small needle sample taken from it" },
});
A.push({
  n: 3, p: "P-1005", type: "lab", date: "2026-11-30", by: "Dr. Chen", for: "Type 2 diabetes monitoring",
  title: "HEMOGLOBIN A1C AND RENAL PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Hemoglobin A1c 8.9 % (reference 4.0-5.6) high", "Estimated average glucose 209 mg/dL", "Fasting glucose 176 mg/dL (reference 70-99) high", "Creatinine 0.84 mg/dL (reference 0.57-1.00)", "eGFR 82 mL/min/1.73 m2", "Urine albumin/creatinine ratio 18 mg/g (reference under 30)", "Prior hemoglobin A1c 7.6 % on 2026-08-28"]],
    ["INTERPRETATION", "Hemoglobin A1c is above the usual treatment goal of 7.0 % and has risen since August. Kidney function is normal."],
    ["COMMENT", ["Results reviewed by the laboratory medical director.", "{{A1}}", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat hemoglobin A1c in 3 months is recommended after any change in therapy.", t: "lab", a: "Repeat hemoglobin A1c", iv: [3, "months"], u: "routine", by: "both", book: "Lab draw, hemoglobin A1c", ind: "A1c 8.9 %", order: "ORD-3101", mode: "done" }],
  card: { st: "already_done", sum: "Priya Raman's A1c was 8.9 %, up from 7.6 %; the lab advises a repeat A1c in 3 months, already ordered (ORD-3101).", test: "blood sugar test", finding: "", next: "a repeat blood sugar test" },
});
A.push({
  n: 4, p: "P-1001", type: "imaging", date: "2026-12-01", by: "Dr. Chen", for: "Persistent cough for 8 weeks",
  title: "CT CHEST WITH CONTRAST", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Cough for 8 weeks, not improved after a course of antibiotics. Current smoker, 30 pack-years."],
    ["TECHNIQUE", "Axial CT of the chest after 75 mL iohexol 350 IV. Coronal and sagittal reformats."],
    ["COMPARISON", "Low-dose screening CT from 2025-10-21."],
    ["FINDINGS", ["Airways: Mild bronchial wall thickening in both lower lobes. No endobronchial lesion.", "Lungs: Mild centrilobular emphysema in the upper lobes. No consolidation. {{A1}} The nodule was not visible on the prior screening study.", ...CHEST_REST]],
    ["IMPRESSION", ["1. Mild bronchial wall thickening, compatible with bronchitis.", "2. No pneumonia.", "3. Mild centrilobular emphysema."]],
  ],
  items: [{ k: "A1", q: "There is a 7 mm solid nodule in the right upper lobe. Follow-up CT chest in 6-12 months is recommended.", t: "imaging", a: "Repeat CT chest without contrast", iv: [6, 12, "months"], u: "routine", by: "both", book: "Radiology, CT chest", ind: "new 7 mm RUL nodule" }],
  card: { st: "edited", note: "She smokes. Bring the scan forward to 3-6 months.", sum: "Maria Lopez's chest CT for cough found a new 7 mm right upper lobe nodule; the report recommends a repeat CT chest in 6-12 months.", test: "chest scan", finding: "a small new spot in your lung", next: "have another chest scan" },
});
A.push({
  n: 5, p: "P-1006", type: "discharge", date: "2026-11-30", by: "Hospital Medicine", for: "Inpatient stay, community-acquired pneumonia",
  title: "DISCHARGE SUMMARY", reader: "Dr. K. Ambrose, Hospital Medicine",
  sections: [
    ["DIAGNOSIS", ["Principal: Community-acquired pneumonia, right lower lobe.", "Secondary: Hypertension. Type 2 diabetes. Mild chronic kidney disease."]],
    ["HOSPITAL COURSE", "Admitted on 2026-11-27 with fever, productive cough and oxygen saturation of 88 % on room air. Chest radiograph showed right lower lobe consolidation. He was treated with ceftriaxone and azithromycin and changed to oral amoxicillin-clavulanate on day 3 once afebrile. Oxygen was weaned to room air by day 2. Creatinine peaked at 1.6 mg/dL and returned to his baseline of 1.2 mg/dL with fluids. Home lisinopril was held for two days and restarted before discharge. He walked the hallway without desaturation before discharge."],
    ["PENDING AT DISCHARGE", "{{A1}}"],
    ["DISCHARGE PLAN", ["1. Amoxicillin-clavulanate 875 mg twice daily through 2026-12-03.", "2. Resume all home medications, including lisinopril 10 mg daily.", "3. Primary care visit already arranged with Dr. Okafor's office.", "4. Return for fever, worsening shortness of breath or confusion."]],
  ],
  items: [{ k: "A1", q: "Blood cultures drawn on 2026-11-27 show no growth at 72 hours; the final report is pending and should be reviewed after discharge.", t: "other", a: "Review final blood culture result and contact patient", iv: [0, 3, "days"], u: "urgent", by: "both", book: "Care team callback, blood culture result", ind: "blood cultures pending at discharge" }],
  card: { st: "edited", note: "Pending cultures go to the PCP to review within 2 weeks. Not urgent unless it turns positive.", sum: "Tomasz Nowak was discharged after pneumonia with final blood cultures still pending; review the final culture result and contact him within 3 days.", test: "hospital stay", lead: "One blood test from your hospital stay was not finished when you went home.", next: "let us check the final result", when: "in the next few days" },
});
A.push({
  n: 6, p: "P-1008", type: "imaging", date: "2026-12-01", by: "Emergency Department", for: "Left lower quadrant pain",
  title: "CT ABDOMEN AND PELVIS WITH CONTRAST", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Two days of left lower quadrant pain and low-grade fever."],
    ["TECHNIQUE", "Axial CT of the abdomen and pelvis in the portal venous phase after 100 mL iohexol 350 IV."],
    ["COMPARISON", "None available."],
    ["FINDINGS", ["Bowel: Sigmoid diverticulosis with wall thickening and pericolic fat stranding in the distal sigmoid colon. No abscess, fistula or free air.", "Kidneys: {{A1}} No hydronephrosis or stones. Left kidney normal.", ...ABD_REST]],
    ["IMPRESSION", ["1. Acute uncomplicated sigmoid diverticulitis.", "2. {{A2}}"]],
  ],
  items: [
    { k: "A1", q: "A 2.3 cm minimally complex cyst in the right kidney lower pole with a few thin septations (Bosniak IIF) warrants follow-up CT or MRI in 6 months.", t: "imaging", a: "CT abdomen renal mass protocol (or MRI)", iv: [6, "months"], u: "routine", by: "auditor", book: "Radiology, CT renal protocol", ind: "2.3 cm Bosniak IIF right renal cyst" },
    { k: "A2", q: "If not performed within the past year, colonoscopy is recommended 6-8 weeks after resolution of symptoms.", t: "referral", a: "GI referral for colonoscopy", iv: [6, 8, "weeks"], u: "routine", by: "both", book: "Gastroenterology, colonoscopy", ind: "sigmoid diverticulitis, last colonoscopy 2024" },
  ],
  card: { st: "approved", sum: "Robert Haines's CT showed sigmoid diverticulitis and a buried 2.3 cm Bosniak IIF right renal cyst; renal CT in 6 months and colonoscopy in 6-8 weeks.", test: "belly scan", finding: "an inflamed spot in the colon and a small fluid pocket on the right kidney", next: "have a colon check in 6 to 8 weeks and another kidney scan in about 6 months", when: "" },
});
A.push({
  n: 7, p: "P-1009", type: "lab", date: "2026-12-01", by: "Dr. Chen", for: "Cardiovascular risk screening",
  title: "LIPID PANEL AND METABOLIC PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Total cholesterol 182 mg/dL (reference under 200)", "LDL cholesterol, calculated 98 mg/dL (reference under 100)", "HDL cholesterol 58 mg/dL (reference over 45)", "Triglycerides 131 mg/dL (reference under 150)", "Non-HDL cholesterol 124 mg/dL", "Glucose, fasting 92 mg/dL (reference 70-99)", "Sodium 140 mmol/L (reference 135-145)", "Potassium 4.3 mmol/L (reference 3.5-5.1)", "Creatinine 0.78 mg/dL (reference 0.57-1.00)", "Alanine aminotransferase 21 U/L (reference 0-32)"]],
    ["INTERPRETATION", "All values within reference ranges. Lipids are at goal for primary prevention."],
    ["COMMENT", ["Fasting specimen, 12 hours confirmed by the patient.", "No additional testing is suggested by the laboratory.", labFooter]],
  ],
});
A.push({
  n: 8, p: "P-1011", type: "pathology", date: "2026-12-01", by: "Dr. R. Feld, Gastroenterology", for: "Screening colonoscopy, polyps removed",
  title: "SURGICAL PATHOLOGY REPORT", reader: "Dr. E. Marchetti, Pathology",
  sections: [
    ["CLINICAL HISTORY", "Average-risk screening colonoscopy. Three polyps removed by cold snare."],
    ["MICROSCOPIC DESCRIPTION", ["A. Ascending colon polyp, 6 mm. Sections show tubular architecture with low-grade dysplasia. No high-grade dysplasia.", "B. Transverse colon polyp, 5 mm. Sections show tubular adenoma with low-grade dysplasia.", "C. Sigmoid colon polyp, 8 mm. Sections show tubular adenoma with low-grade dysplasia. Stalk margin free.", "Levels were examined on all three parts. No invasive carcinoma is identified."]],
    ["DIAGNOSIS", ["A. Ascending colon, polypectomy. Tubular adenoma.", "B. Transverse colon, polypectomy. Tubular adenoma.", "C. Sigmoid colon, polypectomy. Tubular adenoma."]],
    ["COMMENT", "Three tubular adenomas, each under 10 mm, were removed. {{A1}} Correlation with the endoscopic completeness of resection is advised."],
  ],
  items: [{ k: "A1", q: "Surveillance colonoscopy in 3-5 years is recommended.", t: "referral", a: "Surveillance colonoscopy", iv: [3, 5, "years"], u: "routine", by: "both", book: "Gastroenterology, surveillance colonoscopy", ind: "3 tubular adenomas under 10 mm" }],
  card: { st: "approved", fail: { kind: "due", k: "A1", text: "A1: 2026-12-01 + 3 to 5 years gave 2029-11-30 to 2031-11-30; recomputed value is 2029-12-01 to 2031-12-01" }, sum: "Helen Marsh's colon polyp pathology showed three small tubular adenomas; surveillance colonoscopy in 3-5 years.", test: "colon polyp results", finding: "three small growths that were fully removed", next: "have your next colon check" },
});
A.push({
  n: 9, p: "P-1013", type: "imaging", date: "2026-12-02", by: "Dr. Chen", for: "Pelvic pain",
  title: "ULTRASOUND PELVIS, TRANSABDOMINAL AND TRANSVAGINAL", reader: "Dr. P. Varga, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Intermittent right pelvic pain for 3 weeks. Last menstrual period 2026-11-18."],
    ["TECHNIQUE", "Transabdominal and transvaginal grayscale and Doppler ultrasound of the pelvis."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Uterus: Anteverted, 7.8 x 4.1 x 4.6 cm. Homogeneous myometrium. No fibroids.", "Endometrium: 7 mm, appropriate for the menstrual phase.", "Right ovary: 3.1 x 2.0 x 2.2 cm with several small follicles. Normal arterial and venous flow.", "Left ovary: 2.9 x 1.8 x 2.0 cm with a 1.4 cm dominant follicle. Normal flow.", "Adnexa: No adnexal mass. No hydrosalpinx.", "Cul-de-sac: Trace physiologic free fluid."]],
    ["IMPRESSION", ["1. Normal pelvic ultrasound.", "2. No ovarian torsion or adnexal mass.", "3. No imaging follow-up is needed."]],
  ],
});
A.push({
  n: 10, p: "P-1014", type: "lab", date: "2026-12-01", by: "Dr. Okafor", for: "PSA monitoring",
  title: "PROSTATE-SPECIFIC ANTIGEN", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Prostate-specific antigen, total 7.4 ng/mL (reference 0.0-4.0) high", "Free PSA 11 % (a value under 25 % is associated with higher risk)", "Prior total PSA 5.6 ng/mL on 2025-11-18", "Prior total PSA 4.9 ng/mL on 2024-11-12", "Creatinine 1.02 mg/dL (reference 0.76-1.27)"]],
    ["INTERPRETATION", "Total PSA is elevated and higher than prior values. Free PSA percentage is low."],
    ["COMMENT", ["PSA rose 1.8 ng/mL over 12 months, above the usual velocity threshold.", "{{A1}}", "Recent ejaculation, cycling or urinary infection can raise PSA and should be considered.", labFooter]],
  ],
  items: [{ k: "A1", q: "Urology referral within 4 weeks is recommended for further evaluation.", t: "referral", a: "Urology referral", iv: [0, 4, "weeks"], u: "soon", by: "both", book: "Urology, new patient", ind: "PSA 7.4, rising", order: "ORD-3102", mode: "done" }],
  card: { st: "already_done", sum: "Walter Kim's PSA rose to 7.4 ng/mL from 5.6; the lab advises urology referral within 4 weeks, already scheduled (ORD-3102).", test: "PSA blood test", finding: "", next: "a urology visit" },
});
A.push({
  n: 11, p: "P-1015", type: "imaging", date: "2026-12-02", by: "Dr. Alvarez", for: "Cough and fever",
  title: "CHEST X-RAY, 2 VIEWS", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Cough and fever for 5 days. Former smoker, quit 2014."],
    ["TECHNIQUE", CXR_TECH],
    ["COMPARISON", "Chest radiograph 2023-04-11."],
    ["FINDINGS", ["Lungs: Patchy opacity in the right lower lobe, new since 2023. Left lung is clear.", "Pleura: No pleural effusion or pneumothorax.", "Heart and mediastinum: Normal cardiomediastinal silhouette. No hilar enlargement.", "Bones: No acute osseous abnormality. Mild thoracic spondylosis.", ...CXR_EXTRA]],
    ["IMPRESSION", ["1. Right lower lobe opacity, compatible with pneumonia in the appropriate clinical setting.", "2. {{A1}}"]],
  ],
  items: [{ k: "A1", q: "Follow-up chest radiograph in 6-8 weeks is recommended to document resolution.", t: "imaging", a: "Chest X-ray, 2 views", iv: [6, 8, "weeks"], u: "routine", by: "both", book: "Radiology, chest X-ray walk-in", ind: "RLL opacity, document resolution" }],
  card: { st: "edited", note: "Changed the email to say she can get the X-ray at the Elm Street site without an appointment.", sum: "Fatima Haddad's chest X-ray showed a right lower lobe opacity consistent with pneumonia; repeat chest X-ray in 6-8 weeks to confirm it clears.", test: "chest X-ray", finding: "signs of a lung infection", next: "get another chest X-ray to make sure it has cleared" },
});
A.push({
  n: 12, p: "P-1017", type: "lab", date: "2026-12-02", by: "Dr. Chen", for: "Fatigue",
  title: "THYROID PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Thyroid-stimulating hormone 9.6 mIU/L (reference 0.45-4.50) high", "Free T4 1.0 ng/dL (reference 0.8-1.8)", "Thyroid peroxidase antibodies 212 IU/mL (reference under 35) high", "Hemoglobin 13.1 g/dL (reference 11.6-15.9)", "Ferritin 64 ng/mL (reference 15-150)", "Vitamin B12 412 pg/mL (reference 232-1245)"]],
    ["INTERPRETATION", "Elevated TSH with normal free T4, consistent with subclinical hypothyroidism. Positive thyroid peroxidase antibodies. No anemia."],
    ["COMMENT", ["{{A1}}", "Biotin supplements can interfere with this assay; hold for 48 hours before the repeat draw.", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat TSH and free T4 in 6-8 weeks are recommended before starting treatment, as transient elevations are common.", t: "lab", a: "Repeat TSH and free T4", iv: [6, 8, "weeks"], u: "routine", by: "auditor", book: "Lab draw, thyroid panel", ind: "TSH 9.6, free T4 normal" }],
  card: { st: "approved", sum: "Rosa Delgado's thyroid panel showed TSH 9.6 with normal free T4; the lab comment advises repeat TSH and free T4 in 6-8 weeks.", test: "thyroid blood test", finding: "a thyroid level that is a little high", next: "repeat the blood test" },
});
A.push({
  n: 13, p: "P-1018", type: "ed_note", date: "2026-12-02", by: "Emergency Department", for: "Left flank pain",
  title: "EMERGENCY DEPARTMENT NOTE", reader: "Dr. T. Brandt, Emergency Medicine",
  sections: [
    ["CLINICAL HISTORY", "42-year-old man with 6 hours of colicky left flank pain radiating to the groin, with nausea. No fever. No prior stones."],
    ["FINDINGS", ["Vitals: BP 148/88, HR 96, temperature 37.1 C, SpO2 99 % on room air.", "Uncomfortable, shifting position. Left costovertebral angle tenderness. Abdomen soft, nontender. No rebound."]],
    ["RESULTS", ["Urinalysis: 20-50 red cells per high-power field, no nitrite, no leukocyte esterase.", "Creatinine 1.1 mg/dL. White count 9.8.", "CT abdomen and pelvis without contrast (stone protocol): 4 mm obstructing stone at the left ureterovesical junction with mild hydronephrosis. {{A1}}"]],
    ["IMPRESSION", ["1. Left 4 mm ureterovesical junction stone with mild hydronephrosis.", "2. Pain controlled after ketorolac and ondansetron."]],
    ["PLAN", ["Tamsulosin 0.4 mg daily for 2 weeks. Ibuprofen as needed. Strain urine.", "Return precautions reviewed: fever, uncontrolled pain or vomiting.", "Discharged home in stable condition."]],
  ],
  items: [{ k: "A1", q: "Incidental 1.6 cm left adrenal nodule measuring 28 Hounsfield units; a dedicated adrenal protocol CT or MRI in 6-12 months is recommended.", t: "imaging", a: "Adrenal protocol CT abdomen (or adrenal MRI)", iv: [6, 12, "months"], u: "routine", by: "auditor", book: "Radiology, CT adrenal protocol", ind: "1.6 cm indeterminate left adrenal nodule" }],
  card: { st: "approved", sum: "Arjun Mehta's ED stone CT found an incidental 1.6 cm left adrenal nodule; adrenal protocol CT or MRI in 6-12 months.", test: "emergency room scan", finding: "a small spot on a gland above your left kidney", next: "have a follow-up scan of that gland" },
});
A.push({
  n: 14, p: "P-1019", type: "discharge", date: "2026-12-01", by: "Orthopedic Surgery", for: "Inpatient stay, left hip fracture",
  title: "DISCHARGE SUMMARY", reader: "Dr. L. Novotny, Orthopedic Surgery",
  sections: [
    ["DIAGNOSIS", ["Principal: Left femoral neck fracture after a fall at home.", "Procedure: Left hip hemiarthroplasty on 2026-11-27."]],
    ["HOSPITAL COURSE", "Admitted on 2026-11-26 after a mechanical fall. Surgery on hospital day 2 was uncomplicated. Postoperative hemoglobin was 9.8 g/dL and stable without transfusion. Pain was controlled with acetaminophen and low-dose oxycodone. She worked with physical therapy twice daily and walked 40 feet with a walker by day 4. Delirium screening was negative throughout the stay."],
    ["PENDING AT DISCHARGE", "None."],
    ["DISCHARGE PLAN", ["1. Weight bearing as tolerated on the left leg with a walker.", "2. Enoxaparin 40 mg daily for 4 weeks.", "3. {{A1}}", "4. Home physical therapy has been arranged.", "5. Return for wound redness, fever or calf swelling."]],
  ],
  items: [{ k: "A1", q: "Orthopedic clinic visit in 2 weeks for wound check and staple removal.", t: "referral", a: "Orthopedic clinic visit, wound check", iv: [2, "weeks"], u: "routine", by: "both", book: "Orthopedics clinic", ind: "post hemiarthroplasty", order: "ORD-3103", mode: "done" }],
  card: { st: "already_done", sum: "Nora Lindqvist was discharged after left hip hemiarthroplasty; the orthopedic wound check in 2 weeks is already booked (ORD-3103).", test: "hospital discharge notes", finding: "", next: "an orthopedic wound check" },
});
A.push({
  n: 15, p: "P-1021", type: "imaging", date: "2026-12-02", by: "Dr. Chen", for: "Palpable left breast lump",
  title: "DIAGNOSTIC MAMMOGRAM AND ULTRASOUND, LEFT BREAST", reader: "Dr. P. Varga, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Palpable lump in the upper outer left breast noticed by the patient 3 weeks ago."],
    ["TECHNIQUE", "Diagnostic left mammogram with spot compression views and targeted left breast ultrasound."],
    ["COMPARISON", "Screening mammogram 2025-09-30."],
    ["FINDINGS", ["Breast density: Heterogeneously dense.", "Mammogram: Irregular spiculated mass at 10 o'clock in the left breast, new since 2025, corresponding to the palpable area.", "Ultrasound: Irregular hypoechoic mass with angular margins at 10 o'clock, 6 cm from the nipple, measuring 1.4 x 1.1 x 1.0 cm, with internal vascularity.", "Left axilla: No abnormal lymph nodes."]],
    ["IMPRESSION", ["1. Left breast mass at 10 o'clock, BI-RADS 5, highly suggestive of malignancy.", "2. {{A1}}", "3. Results discussed with the patient at the time of the exam."]],
  ],
  items: [{ k: "A1", q: "Ultrasound-guided core needle biopsy of the left breast mass is recommended within 1 week.", t: "biopsy", a: "Ultrasound-guided core biopsy, left breast 10 o'clock", iv: [0, 1, "weeks"], u: "urgent", by: "both", book: "Breast imaging, core biopsy", ind: "BI-RADS 5 left breast mass" }],
  card: { st: "approved", sum: "Mei Lin Zhou's diagnostic mammogram found a 1.4 cm BI-RADS 5 left breast mass, possible malignancy; ultrasound-guided core biopsy within 1 week.", test: "breast imaging", finding: "a lump that needs a tissue sample", next: "have a needle biopsy" },
});
A.push({
  n: 16, p: "P-1022", type: "lab", date: "2026-12-03", by: "Dr. Okafor", for: "Kidney stones and fatigue",
  title: "COMPREHENSIVE METABOLIC PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Calcium 13.2 mg/dL (reference 8.6-10.3) critical high", "Albumin 4.1 g/dL (reference 3.8-4.9)", "Sodium 139 mmol/L (reference 135-145)", "Potassium 4.0 mmol/L (reference 3.5-5.1)", "Chloride 104 mmol/L (reference 98-107)", "Bicarbonate 25 mmol/L (reference 22-29)", "Creatinine 1.0 mg/dL (reference 0.76-1.27)", "Alkaline phosphatase 88 U/L (reference 44-121)"]],
    ["INTERPRETATION", "Comprehensive metabolic panel reviewed. Calcium is markedly elevated. Other values are within reference ranges."],
    ["COMMENT", ["Critical value: calcium 13.2 mg/dL, called to the ordering office and read back on 2026-12-03 at 09:41.", "{{A1}}", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat serum calcium with intact PTH within 2 days is recommended to evaluate hypercalcemia.", t: "lab", a: "Repeat serum calcium and intact PTH", iv: [0, 2, "days"], u: "urgent", by: "both", book: "Lab draw, same or next day", ind: "critical calcium 13.2 mg/dL" }],
  card: { st: "approved", fail: { kind: "summary", text: "41 words (limit 35)" }, sum: "Oluwaseun Bello's metabolic panel showed a critical calcium of 13.2 mg/dL; repeat calcium with intact PTH within 2 days.", test: "blood test", finding: "a calcium level that is higher than it should be", next: "come in for a repeat blood test" },
});
A.push({
  n: 17, p: "P-1023", type: "specialist_letter", date: "2026-12-03", by: "Dr. Alvarez", for: "Cardiology consult, heart murmur",
  title: "CARDIOLOGY CONSULTATION LETTER", reader: "Dr. F. Whitlock, Cardiology",
  sections: [
    ["CLINICAL HISTORY", "Thank you for referring Mrs. Halvorsen, a 77-year-old woman with a new systolic murmur and mild exertional shortness of breath when climbing two flights of stairs. No chest pain, syncope or edema."],
    ["FINDINGS", ["Exam: Grade III/VI late-peaking systolic ejection murmur at the right upper sternal border. Soft second heart sound. Lungs clear. No edema.", "Electrocardiogram: Sinus rhythm, 72 beats per minute, left ventricular hypertrophy by voltage.", "Echocardiogram today: Aortic valve area 1.2 cm2, mean gradient 24 mmHg, peak velocity 3.4 m/s. Ejection fraction 60 %. No other significant valve disease."]],
    ["ASSESSMENT", "Moderate calcific aortic stenosis. Her exertional symptoms are mild and likely related to deconditioning, but we will watch closely."],
    ["RECOMMENDATIONS", ["1. {{A1}}", "2. Continue amlodipine 5 mg daily; blood pressure is at goal.", "3. She should report chest pain, fainting or worsening breathlessness right away.", "4. I will see her back after the echocardiogram."]],
  ],
  items: [{ k: "A1", q: "Repeat transthoracic echocardiogram in 12 months.", t: "imaging", a: "Transthoracic echocardiogram", iv: [12, "months"], u: "routine", by: "both", book: "Cardiology, echocardiography lab", ind: "moderate aortic stenosis" }],
  card: { st: "rejected", note: "Cardiology orders its own echo. This letter is for my information only.", sum: "Ingrid Halvorsen's cardiology letter reports moderate aortic stenosis; cardiology recommends a repeat echocardiogram in 12 months.", test: "heart visit", lead: "Your heart doctor found that one of your heart valves is a little narrow.", next: "have a repeat heart ultrasound" },
});
A.push({
  n: 18, p: "P-1024", type: "imaging", date: "2026-12-03", by: "Dr. Nakamura", for: "Right upper quadrant discomfort",
  title: "ULTRASOUND ABDOMEN, COMPLETE", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Intermittent right upper quadrant discomfort after meals for 2 months."],
    ["TECHNIQUE", "Complete grayscale and color Doppler ultrasound of the abdomen."],
    ["COMPARISON", "Ultrasound 2026-04-09 performed at an outside facility, report only."],
    ["FINDINGS", ["Liver: 16.1 cm, diffusely increased echogenicity. No focal lesion. Portal vein patent with normal flow.", "Gallbladder: No stones or wall thickening. Negative sonographic Murphy sign. {{A1}}", "Common bile duct: 4 mm.", "Pancreas: Visualized head and body are normal.", "Kidneys: Right 10.9 cm, left 11.2 cm, no hydronephrosis or stones.", "Spleen: 10.4 cm.", "Aorta: Normal caliber where seen."]],
    ["IMPRESSION", ["1. No gallstones or acute cholecystitis.", "2. Mild hepatic steatosis."]],
  ],
  items: [{ k: "A1", q: "An 8 mm nonmobile polyp along the gallbladder fundus is unchanged; follow-up ultrasound in 6-12 months is recommended.", t: "imaging", a: "Limited right upper quadrant ultrasound (gallbladder)", iv: [6, 12, "months"], u: "routine", by: "both", book: "Radiology, abdominal ultrasound", ind: "8 mm gallbladder polyp", order: "ORD-3104", mode: "missed" }],
  card: { st: "rejected", note: "GI already booked this ultrasound for June. Check what is scheduled, not just new orders.", sum: "Luis Herrera's abdominal ultrasound noted an unchanged 8 mm gallbladder polyp in FINDINGS; follow-up gallbladder ultrasound in 6-12 months.", test: "belly ultrasound", finding: "a small growth in your gallbladder that has not changed", next: "have another ultrasound" },
});
A.push({
  n: 19, p: "P-1025", type: "lab", date: "2026-12-03", by: "Dr. Chen", for: "Annual physical",
  title: "BASIC METABOLIC PANEL AND CBC", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Sodium 138 mmol/L (reference 135-145)", "Potassium 4.1 mmol/L (reference 3.5-5.1)", "Chloride 102 mmol/L (reference 98-107)", "Bicarbonate 26 mmol/L (reference 22-29)", "Glucose 88 mg/dL (reference 70-99)", "Creatinine 0.71 mg/dL (reference 0.57-1.00)", "Hemoglobin 12.9 g/dL (reference 11.6-15.9)", "White blood cells 6.4 x10^3/uL (reference 3.4-10.8)", "Platelets 251 x10^3/uL (reference 150-450)"]],
    ["INTERPRETATION", "All values are within reference ranges."],
    ["COMMENT", ["No critical values. No further testing is suggested by the laboratory.", labFooter]],
  ],
});
A.push({
  n: 20, p: "P-1026", type: "imaging", date: "2026-12-03", by: "Dr. Okafor", for: "Dizziness",
  title: "MRI BRAIN WITHOUT AND WITH CONTRAST", reader: "Dr. M. Iyer, Neuroradiology",
  sections: [
    ["CLINICAL HISTORY", "Intermittent dizziness for 6 weeks. No focal weakness. Current smoker."],
    ["TECHNIQUE", "Multiplanar multisequence MRI of the brain before and after 7 mL gadoterate IV."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Brain: No acute infarct on diffusion-weighted images. No hemorrhage or mass effect. Scattered periventricular white matter T2 hyperintensities, compatible with mild chronic small vessel ischemic change.", "Ventricles: Normal size for age.", "Vessels: Normal flow voids.", "Pituitary: Incidental 6 mm hypoenhancing lesion in the right pituitary gland, compatible with a microadenoma. No optic chiasm compression. {{A1}} {{A2}}", "Orbits, sinuses and mastoids: Unremarkable."]],
    ["IMPRESSION", ["1. No acute intracranial abnormality.", "2. Mild chronic small vessel ischemic change."]],
  ],
  items: [
    { k: "A1", q: "Recommend serum prolactin and IGF-1 within 4 weeks.", t: "lab", a: "Serum prolactin and IGF-1", iv: [0, 4, "weeks"], u: "routine", by: "both", book: "Lab draw, pituitary hormones", ind: "6 mm pituitary microadenoma" },
    { k: "A2", q: "A dedicated pituitary MRI in 12 months is suggested.", t: "imaging", a: "MRI pituitary protocol", iv: [12, "months"], u: "routine", by: "auditor", book: "Radiology, MRI pituitary", ind: "6 mm pituitary microadenoma" },
  ],
  card: { st: "approved", fail: { kind: "quote", k: "A2", text: "A2 quote not found: Auditor wrote \"Dedicated pituitary MRI in 12 months is recommended\"; the report says \"is suggested\"" }, sum: "Thomas Byrne's brain MRI found an incidental 6 mm pituitary microadenoma; prolactin and IGF-1 within 4 weeks and pituitary MRI in 12 months.", test: "brain MRI", finding: "a tiny spot on a gland at the base of the brain", next: "have a blood test within 4 weeks and a follow-up MRI in about a year", when: "" },
});
A.push({
  n: 21, p: "P-1027", type: "pathology", date: "2026-12-04", by: "Dermatology", for: "Changing mole, left upper back",
  title: "DERMATOPATHOLOGY REPORT", reader: "Dr. E. Marchetti, Pathology",
  sections: [
    ["CLINICAL HISTORY", "Changing pigmented lesion on the left upper back, 7 mm. Shave biopsy. Rule out dysplastic nevus."],
    ["MICROSCOPIC DESCRIPTION", "Sections show a compound melanocytic proliferation with bridging of rete ridges, lamellar fibroplasia and moderate cytologic atypia. There is no pagetoid spread, no dermal mitotic activity and normal maturation with depth. Melanocytes extend to the peripheral margin of the specimen. The deep margin is clear."],
    ["DIAGNOSIS", "Skin, left upper back, shave biopsy. Compound dysplastic nevus with moderate cytologic atypia, extending to the peripheral margin."],
    ["COMMENT", ["{{A1}}", "Immunostains were not required for this diagnosis.", "The case was reviewed at the departmental consensus conference."]],
  ],
  items: [{ k: "A1", q: "Re-excision with 5 mm margins is recommended within 3 months given moderate atypia at the margin.", t: "biopsy", a: "Re-excision of left upper back nevus, 5 mm margins", iv: [0, 3, "months"], u: "routine", by: "auditor", book: "Dermatology, minor procedure", ind: "moderately dysplastic nevus, positive margin" }],
  card: { st: "approved", sum: "Yuki Sato's skin biopsy showed a moderately dysplastic nevus at the margin; the pathology comment advises re-excision with 5 mm margins within 3 months.", test: "skin biopsy", finding: "an unusual mole that was not fully removed", next: "have the rest of the mole removed" },
});
A.push({
  n: 22, p: "P-1028", type: "specialist_letter", date: "2026-12-04", by: "Dr. Nakamura", for: "Gastroenterology consult, reflux",
  title: "GASTROENTEROLOGY CONSULTATION LETTER", reader: "Dr. M. Osei, Gastroenterology",
  sections: [
    ["CLINICAL HISTORY", "Thank you for referring Mr. Ferreira for long-standing heartburn, now nightly despite over-the-counter antacids. No trouble swallowing, weight loss or bleeding."],
    ["FINDINGS", ["Upper endoscopy on 2026-12-02 showed a 3 cm segment of salmon-colored mucosa above the gastroesophageal junction and a small hiatal hernia. Four-quadrant biopsies were taken every 2 cm.", "{{A1}}"]],
    ["ASSESSMENT", "Suspected short-segment Barrett's esophagus with chronic reflux disease and a small hiatal hernia."],
    ["RECOMMENDATIONS", ["1. Omeprazole 40 mg daily before breakfast.", "2. Raise the head of the bed and avoid meals within 3 hours of bedtime.", "3. Weight loss of 5-7 % would also help his symptoms.", "4. We will send the pathology result when it is final."]],
  ],
  items: [{ k: "A1", q: "The surveillance interval will depend on the final pathology, which was not available when this letter was written.", t: "referral", a: "Surveillance upper endoscopy (interval pending pathology)", iv: null, u: "routine", by: "both", book: "Gastroenterology, upper endoscopy", ind: "suspected Barrett's esophagus", note: "No interval stated; the doctor must set the timing once pathology is final." }],
  card: { st: "needs_review", sum: "Daniel Ferreira's GI letter reports suspected Barrett's esophagus; surveillance endoscopy timing depends on pathology that is not yet final.", test: "stomach and swallowing tube exam", finding: "changes in the lining of your swallowing tube", next: "plan your next scope exam", when: "once the lab results are final" },
});
A.push({
  n: 23, p: "P-1029", type: "imaging", date: "2026-12-04", by: "Dr. Chen", for: "Preoperative evaluation",
  title: "CHEST X-RAY, 2 VIEWS", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Preoperative chest radiograph before elective knee surgery. Current smoker."],
    ["TECHNIQUE", CXR_TECH],
    ["COMPARISON", "Chest radiograph 2024-02-15."],
    ["FINDINGS", ["Lungs: Clear. Mild hyperinflation, unchanged. No nodule or mass is seen.", "Pleura: No pleural effusion or pneumothorax.", "Heart and mediastinum: Heart size is normal. Mediastinal contours are normal.", "Bones: No acute osseous abnormality. Mild degenerative change of the thoracic spine.", ...CXR_EXTRA, "Preoperative note: No contraindication to anesthesia is seen on this study."]],
    ["IMPRESSION", ["1. No acute cardiopulmonary abnormality.", "2. Stable mild hyperinflation.", "3. No imaging follow-up is needed."]],
  ],
});
A.push({
  n: 24, p: "P-1030", type: "discharge", date: "2026-12-04", by: "Hospital Medicine", for: "Inpatient stay, heart failure",
  title: "DISCHARGE SUMMARY", reader: "Dr. K. Ambrose, Hospital Medicine",
  sections: [
    ["DIAGNOSIS", ["Principal: Acute on chronic heart failure with reduced ejection fraction.", "Secondary: Chronic kidney disease stage 3a. Atrial fibrillation, rate controlled."]],
    ["HOSPITAL COURSE", "Admitted on 2026-11-30 with 6 kg weight gain and leg swelling. Treated with IV furosemide with net loss of 5.2 L. Echocardiogram showed ejection fraction 30 %, unchanged from 2025. A CT abdomen on 2026-12-01 for abdominal discomfort showed no acute process. {{A1}} Creatinine was stable at 1.4 mg/dL. Potassium stayed between 4.0 and 4.8 mmol/L."],
    ["PENDING AT DISCHARGE", "None."],
    ["DISCHARGE PLAN", ["1. Furosemide 40 mg twice daily. Weigh every morning and call for a gain over 1 kg in a day.", "2. Continue metoprolol succinate 50 mg daily and apixaban 5 mg twice daily.", "3. Low-sodium diet, under 2 g per day.", "4. Cardiology clinic visit already scheduled for 2026-12-14."]],
  ],
  items: [{ k: "A1", q: "CT also showed an incidental 4.2 cm infrarenal abdominal aortic aneurysm; surveillance ultrasound in 12 months is recommended.", t: "imaging", a: "Aortic duplex ultrasound (AAA surveillance)", iv: [12, "months"], u: "routine", by: "auditor", book: "Vascular lab, aortic ultrasound", ind: "4.2 cm infrarenal AAA" }],
  card: { st: "approved", sum: "Frank Novak's heart failure discharge summary mentions an incidental 4.2 cm abdominal aortic aneurysm; surveillance aortic ultrasound in 12 months.", test: "hospital stay", lead: "A scan during your hospital stay showed a slightly widened blood vessel in your belly.", next: "have an ultrasound to check it" },
});

// ---------------- case B ----------------
B.push({
  n: 1, p: "P-1012", type: "imaging", date: "2026-12-07", by: "Emergency Department", for: "Chest pain, rule out pulmonary embolism",
  title: "CT ANGIOGRAPHY CHEST WITH CONTRAST", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Acute chest pain and shortness of breath. Elevated D-dimer. Evaluate for pulmonary embolism."],
    ["TECHNIQUE", "Contrast-enhanced CT of the chest with pulmonary arterial phase imaging. 80 mL iohexol 350 IV."],
    ["COMPARISON", "Chest X-ray from the same day."],
    ["FINDINGS", ["Pulmonary arteries: Well opacified without filling defect.", "Lungs: Mild paraseptal emphysema at the apices. {{A1}} No consolidation.", ...CHEST_REST]],
    ["IMPRESSION", ["1. No pulmonary embolism.", "2. Mild apical paraseptal emphysema."]],
  ],
  items: [{ k: "A1", q: "There is a 7 mm solid nodule in the right upper lobe. Follow-up CT chest in 6-12 months is recommended.", t: "imaging", a: "Repeat CT chest without contrast", iv: [3, 6, "months"], orig: "6-12 months", rule: "R-001", u: "routine", by: "auditor", book: "Radiology, CT chest", ind: "7 mm RUL nodule, current smoker" }],
  card: { st: "waiting", sum: "Kwame Mensah's CT angiogram for chest pain showed no clot but a buried 7 mm right upper lobe nodule; as a smoker, repeat CT chest in 3-6 months.", test: "chest scan", finding: "no blood clot, and a small spot in your lung", next: "have another chest scan" },
});
B.push({
  n: 2, p: "P-1020", type: "imaging", date: "2026-12-07", by: "Emergency Department", for: "Right lower quadrant pain",
  title: "CT ABDOMEN AND PELVIS WITH CONTRAST", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Right lower quadrant pain for one day. Evaluate for appendicitis."],
    ["TECHNIQUE", "Axial CT of the abdomen and pelvis in the portal venous phase after 100 mL iohexol 350 IV."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Lung bases: {{A1}} No pleural effusion.", "Appendix: Normal caliber, 5 mm, with no periappendiceal stranding.", "Bowel: Mild fecal loading. No obstruction or wall thickening.", ...ABD_REST.slice(0, 6), "Kidneys: Normal enhancement. No hydronephrosis or stones."]],
    ["IMPRESSION", ["1. Normal appendix.", "2. No acute abdominal or pelvic process."]],
  ],
  items: [{ k: "A1", q: "A 6 mm solid nodule in the left lower lobe is partially imaged; dedicated CT chest in 6-12 months is recommended.", t: "imaging", a: "CT chest without contrast", iv: [3, 6, "months"], orig: "6-12 months", rule: "R-001", u: "routine", by: "both", book: "Radiology, CT chest", ind: "6 mm LLL nodule, current smoker" }],
  card: { st: "waiting", sum: "Marcus Reed's CT for right lower quadrant pain was normal but showed a 6 mm left lower lobe nodule; as a smoker, CT chest in 3-6 months.", test: "belly scan", finding: "a normal appendix, and a small spot at the bottom of your lung", next: "have a chest scan" },
});
B.push({
  n: 3, p: "P-1029", type: "imaging", date: "2026-12-07", by: "Dr. Chen", for: "Chronic cough",
  title: "CT CHEST WITHOUT CONTRAST", reader: "Dr. M. Iyer, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Chronic cough for 3 months. Current smoker, 25 pack-years. Chest X-ray on 2026-12-04 was clear."],
    ["TECHNIQUE", "Axial CT of the chest without contrast. Thin-section lung reconstructions."],
    ["COMPARISON", "Chest radiograph 2026-12-04."],
    ["FINDINGS", ["Airways: Diffuse mild bronchial wall thickening. No bronchiectasis.", "Lungs: {{A1}} No consolidation or ground-glass opacity. No emphysema.", ...CHEST_REST]],
    ["IMPRESSION", ["1. Mild bronchial wall thickening, compatible with bronchitis in a smoker.", "2. No acute abnormality."]],
  ],
  items: [{ k: "A1", q: "An 8 mm solid nodule in the left upper lobe (series 3, image 52). Follow-up CT chest in 6-12 months is recommended.", t: "imaging", a: "Repeat CT chest without contrast", iv: [3, 6, "months"], orig: "6-12 months", rule: "R-001", u: "routine", by: "finder", book: "Radiology, CT chest", ind: "8 mm LUL nodule, current smoker" }],
  card: { st: "waiting", fail: { kind: "due", k: "A1", text: "A1: 2026-12-07 + 3 to 6 months gave 2027-03-07 to 2027-06-09; recomputed value is 2027-03-07 to 2027-06-07" }, sum: "Leila Karimi's chest CT for cough found an 8 mm left upper lobe nodule missing from the impression; as a smoker, repeat CT chest in 3-6 months.", test: "chest scan", finding: "a small spot in your lung", next: "have another chest scan" },
});
B.push({
  n: 4, p: "P-1003", type: "pathology", date: "2026-12-08", by: "Dr. Nakamura", for: "Thyroid nodule, fine-needle aspiration",
  title: "CYTOPATHOLOGY REPORT, THYROID FNA", reader: "Dr. E. Marchetti, Pathology",
  sections: [
    ["CLINICAL HISTORY", "Right lower pole thyroid nodule, 1.8 cm, ACR TI-RADS 4 on ultrasound 2026-11-30. Ultrasound-guided fine-needle aspiration, 4 passes."],
    ["MICROSCOPIC DESCRIPTION", "Smears are adequate, with more than six groups of benign follicular cells, each with at least ten cells. Abundant colloid and scattered macrophages are present. There is no nuclear enlargement, crowding, grooves or pseudoinclusions. No lymphocytic background. Liquid-based preparation shows the same features."],
    ["DIAGNOSIS", ["Thyroid, right lower pole nodule, fine-needle aspiration. Benign follicular nodule (Bethesda category II).", "{{A1}}"]],
    ["COMMENT", "Findings are consistent with a colloid or adenomatoid nodule. The risk of malignancy for this category is low."],
  ],
  items: [{ k: "A1", q: "Repeat thyroid ultrasound in 12-24 months is recommended.", t: "imaging", a: "Thyroid ultrasound", iv: [12, 24, "months"], u: "routine", by: "both", book: "Radiology, thyroid ultrasound", ind: "benign Bethesda II nodule, 1.8 cm" }],
  card: { st: "waiting", sum: "Aiko Tanaka's thyroid needle biopsy was benign (Bethesda II); the diagnosis advises a repeat thyroid ultrasound in 12-24 months.", test: "thyroid biopsy", finding: "a benign result, which is good news", next: "have a repeat thyroid ultrasound", reassure: "No treatment is needed now." },
});
B.push({
  n: 5, p: "P-1007", type: "imaging", date: "2026-12-07", by: "Dr. Alvarez", for: "Persistent cough after viral illness",
  title: "CT CHEST WITHOUT CONTRAST", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Cough for 6 weeks after a viral illness. Never smoker."],
    ["TECHNIQUE", "Axial CT of the chest without contrast. Thin-section lung reconstructions."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Airways: Patent central airways. Minimal bronchial wall thickening.", "Lungs: Faint residual ground-glass opacity in the left lower lobe. {{A1}}", ...CHEST_REST]],
    ["IMPRESSION", ["1. Faint residual left lower lobe ground-glass opacity, likely post-infectious.", "2. No acute cardiopulmonary process."]],
  ],
  items: [{ k: "A1", q: "A 7 mm solid nodule in the right middle lobe; follow-up CT chest in 6-12 months is recommended.", t: "imaging", a: "Repeat CT chest without contrast", iv: [6, 12, "months"], u: "routine", by: "finder", book: "Radiology, CT chest", ind: "7 mm RML nodule, never smoker", note: "Not a current smoker, so R-001 does not apply; report interval kept." }],
  card: { st: "waiting", sum: "Grace Adeyemi's chest CT for cough found a 7 mm right middle lobe nodule not in the impression; she does not smoke, so CT chest in 6-12 months.", test: "chest scan", finding: "a small spot in your lung", next: "have another chest scan" },
});
B.push({
  n: 6, p: "P-1016", type: "discharge", date: "2026-12-08", by: "Hospital Medicine", for: "Inpatient stay, COPD exacerbation",
  title: "DISCHARGE SUMMARY", reader: "Dr. K. Ambrose, Hospital Medicine",
  sections: [
    ["DIAGNOSIS", ["Principal: Acute exacerbation of COPD.", "Secondary: Tobacco use disorder. Hypertension."]],
    ["HOSPITAL COURSE", "Admitted on 2026-12-05 with increased cough, purulent sputum and wheezing. Treated with nebulized albuterol and ipratropium, prednisone 40 mg daily and doxycycline. Oxygen was weaned to room air on day 2. Chest X-ray showed hyperinflation without pneumonia. Smoking cessation was discussed at length and nicotine patches were started."],
    ["PENDING AT DISCHARGE", "{{A1}}"],
    ["DISCHARGE PLAN", ["1. Prednisone 40 mg daily to complete 5 days.", "2. Doxycycline 100 mg twice daily through 2026-12-10.", "3. Start tiotropium inhaler daily; albuterol as needed.", "4. Nicotine patch 21 mg daily.", "5. Pulmonary function tests already booked for 2027-01-12."]],
  ],
  items: [{ k: "A1", q: "Sputum culture collected on 2026-12-05 is pending; the final result should be reviewed after discharge.", t: "other", a: "PCP to review final sputum culture", iv: [0, 2, "weeks"], rule: "R-002", u: "routine", by: "both", book: "Dr. Nakamura, result review", ind: "sputum culture pending at discharge" }],
  card: { st: "waiting", sum: "Eli Goldberg left the hospital after a COPD flare with a sputum culture pending; Dr. Nakamura to review the final result within 2 weeks.", test: "hospital stay", lead: "One lab test from your hospital stay was not finished when you went home.", reassure: "This is routine.", next: "let Dr. Nakamura check the final result" },
});
B.push({
  n: 7, p: "P-1017", type: "discharge", date: "2026-12-08", by: "Hospital Medicine", for: "Inpatient stay, cellulitis",
  title: "DISCHARGE SUMMARY", reader: "Dr. J. Castillo, Hospital Medicine",
  sections: [
    ["DIAGNOSIS", ["Principal: Cellulitis of the right lower leg.", "Secondary: Subclinical hypothyroidism. Venous insufficiency."]],
    ["HOSPITAL COURSE", "Admitted on 2026-12-05 with spreading redness and warmth of the right shin and a temperature of 38.4 C. Venous duplex showed no deep vein thrombosis. Treated with IV cefazolin with steady improvement and changed to oral cephalexin on day 3. The marked border receded by more than half before discharge. She was afebrile for 48 hours."],
    ["PENDING AT DISCHARGE", "{{A1}}"],
    ["DISCHARGE PLAN", ["1. Cephalexin 500 mg four times daily through 2026-12-12.", "2. Elevate the leg when seated. Compression stockings once redness resolves.", "3. Return for fever, spreading redness or new pain.", "4. Thyroid testing is already planned by her primary care office."]],
  ],
  items: [{ k: "A1", q: "Final blood culture results (collected 2026-12-05) are pending at discharge.", t: "other", a: "PCP to review final blood culture", iv: [0, 2, "weeks"], rule: "R-002", u: "routine", by: "both", book: "Dr. Chen, result review", ind: "blood cultures pending at discharge" }],
  card: { st: "waiting", sum: "Rosa Delgado was discharged after leg cellulitis with final blood cultures pending; Dr. Chen to review the result within 2 weeks.", test: "hospital stay", lead: "One blood test from your hospital stay was not finished when you went home.", reassure: "This is routine.", next: "let Dr. Chen check the final result" },
});
B.push({
  n: 8, p: "P-1008", type: "imaging", date: "2026-12-08", by: "Dr. Nakamura", for: "Mildly elevated liver enzymes",
  title: "ULTRASOUND ABDOMEN, RIGHT UPPER QUADRANT", reader: "Dr. P. Varga, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Alanine aminotransferase 58 U/L. No abdominal pain."],
    ["TECHNIQUE", "Grayscale and color Doppler ultrasound of the right upper quadrant."],
    ["COMPARISON", "CT abdomen and pelvis 2026-12-01."],
    ["FINDINGS", ["Liver: 15.2 cm, smooth contour, mildly increased echogenicity. No focal lesion. Hepatopetal portal venous flow.", "Gallbladder: Normal. No stones, sludge or wall thickening.", "Common bile duct: 5 mm, normal for age.", "Pancreas: Head and body unremarkable.", "Right kidney: The lower pole cyst is better characterized on the recent CT; see that report.", "Ascites: None."]],
    ["IMPRESSION", ["1. Mild hepatic steatosis.", "2. No biliary dilation or gallstones.", "3. No additional imaging follow-up is recommended from this study."]],
  ],
});
B.push({
  n: 9, p: "P-1014", type: "specialist_letter", date: "2026-12-07", by: "Dr. Okafor", for: "Urology consult, rising PSA",
  title: "UROLOGY CONSULTATION LETTER", reader: "Dr. A. Ibarra, Urology",
  sections: [
    ["CLINICAL HISTORY", "Thank you for referring Mr. Kim, 79, for a PSA of 7.4 ng/mL, up from 5.6 ng/mL a year ago. Mild nighttime urination twice a night. No blood in the urine, bone pain or weight loss."],
    ["FINDINGS", ["Digital rectal exam: Smooth, enlarged prostate, about 45 g, without a discrete nodule.", "Post-void residual by bladder scan: 60 mL.", "Urinalysis: Negative."]],
    ["ASSESSMENT", "Rising PSA with a low free PSA fraction. Benign prostatic enlargement is likely, but a clinically significant cancer cannot be excluded without imaging."],
    ["RECOMMENDATIONS", ["1. {{A1}}", "2. Continue tamsulosin 0.4 mg nightly.", "3. Biopsy only if the MRI shows a PI-RADS 3 or higher lesion.", "4. We placed the MRI order at today's visit."]],
  ],
  items: [{ k: "A1", q: "Multiparametric MRI of the prostate within 6 weeks, followed by a visit to review results.", t: "imaging", a: "MRI prostate, multiparametric", iv: [0, 6, "weeks"], u: "soon", by: "both", book: "Radiology, MRI prostate", ind: "PSA 7.4, rising", order: "ORD-3105", mode: "rule3", rule: "R-003" }],
  card: { st: "already_done", sum: "Walter Kim's urology letter recommends prostate MRI within 6 weeks for a rising PSA; urology already booked it for Dec 29 (ORD-3105).", test: "urology visit", finding: "", next: "a prostate MRI" },
});
B.push({
  n: 10, p: "P-1011", type: "imaging", date: "2026-12-08", by: "Dr. Alvarez", for: "Osteoporosis screening",
  title: "DXA BONE DENSITOMETRY", reader: "Dr. M. Iyer, Radiology",
  sections: [
    ["CLINICAL HISTORY", "71-year-old woman, postmenopausal, on no bone-active medication. Mother had a hip fracture."],
    ["TECHNIQUE", "Dual-energy X-ray absorptiometry of the lumbar spine (L1-L4) and both hips."],
    ["COMPARISON", "DXA 2023-06-14."],
    ["FINDINGS", ["Lumbar spine L1-L4: Bone mineral density 0.842 g/cm2, T-score -2.3, a 4.1 % decrease since 2023.", "Left femoral neck: 0.598 g/cm2, T-score -2.7.", "Right femoral neck: 0.611 g/cm2, T-score -2.6.", "Left total hip: 0.702 g/cm2, T-score -2.0.", "10-year fracture risk (FRAX): major osteoporotic 24 %, hip 5.1 %."]],
    ["IMPRESSION", ["1. Osteoporosis by WHO criteria, lowest T-score -2.7 at the left femoral neck.", "2. Significant loss at the spine since 2023.", "3. {{A1}}"]],
  ],
  items: [{ k: "A1", q: "Repeat DXA in 2 years is recommended to monitor treatment response.", t: "imaging", a: "DXA bone density scan", iv: [2, "years"], u: "routine", by: "both", book: "Radiology, DXA", ind: "osteoporosis, T-score -2.7" }],
  card: { st: "waiting", sum: "Helen Marsh's DXA shows osteoporosis with a lowest T-score of -2.7 at the left femoral neck; repeat DXA in 2 years to monitor treatment.", test: "bone density scan", finding: "thinner bones than normal", next: "have another bone density scan" },
});
B.push({
  n: 11, p: "P-1022", type: "lab", date: "2026-12-08", by: "Dr. Okafor", for: "Hypercalcemia follow-up",
  title: "CALCIUM, PTH AND VITAMIN D", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Calcium 11.4 mg/dL (reference 8.6-10.3) high", "Ionized calcium 1.48 mmol/L (reference 1.15-1.33) high", "Intact parathyroid hormone 98 pg/mL (reference 15-65) high", "25-hydroxy vitamin D 24 ng/mL (reference 30-100) low", "Phosphorus 2.3 mg/dL (reference 2.5-4.5) low", "Creatinine 0.9 mg/dL (reference 0.76-1.27)", "Prior calcium 13.2 mg/dL on 2026-12-03"]],
    ["INTERPRETATION", "Elevated calcium with an inappropriately elevated PTH, consistent with primary hyperparathyroidism. Calcium has improved since 2026-12-03."],
    ["COMMENT", ["{{A1}} {{A2}}", "A 24-hour urine calcium may help exclude familial hypocalciuric hypercalcemia.", labFooter]],
  ],
  items: [
    { k: "A1", q: "Endocrinology referral within 4 weeks is recommended.", t: "referral", a: "Endocrinology referral", iv: [0, 4, "weeks"], u: "soon", by: "both", book: "Endocrinology, new patient", ind: "primary hyperparathyroidism" },
    { k: "A2", q: "A DXA scan within 3 months is also recommended to assess bone density.", t: "imaging", a: "DXA bone density scan", iv: [0, 3, "months"], u: "routine", by: "auditor", book: "Radiology, DXA", ind: "primary hyperparathyroidism" },
  ],
  card: { st: "waiting", sum: "Oluwaseun Bello's labs show calcium 11.4 with PTH 98, consistent with primary hyperparathyroidism; endocrinology referral within 4 weeks and DXA within 3 months.", test: "calcium blood tests", finding: "a gland in your neck that is making too much of a hormone", next: "see a hormone specialist within 4 weeks and have a bone density scan within 3 months", when: "" },
});
B.push({
  n: 12, p: "P-1024", type: "imaging", date: "2026-12-08", by: "Dr. Nakamura", for: "Annual lung cancer screening",
  title: "LOW-DOSE CT CHEST, LUNG CANCER SCREENING", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Annual lung cancer screening. Current smoker, 45 pack-years. No symptoms."],
    ["TECHNIQUE", "Low-dose axial CT of the chest without contrast. CTDIvol 1.4 mGy."],
    ["COMPARISON", "Screening CT 2025-12-02."],
    ["FINDINGS", ["Lungs: Stable 4 mm solid nodule in the left lower lobe (series 2, image 188), unchanged since 2025. Moderate centrilobular emphysema. No new nodule.", "Airways: Patent.", "Heart: Moderate coronary artery calcification.", "Pleura: No effusion.", "Mediastinum: No lymphadenopathy.", "Upper abdomen: Unremarkable."]],
    ["IMPRESSION", ["1. Lung-RADS category 2, benign appearance or behavior.", "2. {{A1}}", "3. Moderate coronary artery calcification; consider cardiovascular risk management."]],
  ],
  items: [{ k: "A1", q: "Continue annual screening with low-dose CT in 12 months.", t: "imaging", a: "Low-dose CT lung cancer screening", iv: [12, "months"], u: "routine", by: "both", book: "Radiology, lung screening CT", ind: "Lung-RADS 2", note: "Nodule is 4 mm, so R-001 (6-8 mm) does not apply." }],
  card: { st: "waiting", sum: "Luis Herrera's screening CT is Lung-RADS 2 with a stable 4 mm nodule; continue annual low-dose CT screening in 12 months.", test: "yearly lung screening scan", finding: "no new changes", next: "have your next yearly screening scan", reassure: "This is a good result." },
});
B.push({
  n: 13, p: "P-1026", type: "lab", date: "2026-12-08", by: "Dr. Okafor", for: "Pituitary microadenoma workup",
  title: "PITUITARY HORMONE PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Prolactin 11.2 ng/mL (reference 4.0-15.2)", "Insulin-like growth factor 1 142 ng/mL (reference 59-225 for age)", "Morning cortisol 13.8 ug/dL (reference 6.2-19.4)", "Thyroid-stimulating hormone 1.9 mIU/L (reference 0.45-4.50)", "Free T4 1.2 ng/dL (reference 0.8-1.8)", "Testosterone, total 412 ng/dL (reference 264-916)", "Sodium 141 mmol/L (reference 135-145)"]],
    ["INTERPRETATION", "All pituitary hormone values are within reference ranges. No evidence of hormone excess or deficiency."],
    ["COMMENT", ["Specimen drawn at 08:05 as requested.", "No further laboratory testing is suggested.", labFooter]],
  ],
});
B.push({
  n: 14, p: "P-1028", type: "imaging", date: "2026-12-08", by: "Dr. Nakamura", for: "Fever and cough",
  title: "CHEST X-RAY, 2 VIEWS", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Fever and productive cough for 4 days."],
    ["TECHNIQUE", CXR_TECH],
    ["COMPARISON", "None available."],
    ["FINDINGS", ["Lungs: Dense consolidation in the left lower lobe with air bronchograms. Right lung clear.", "Pleura: Small left pleural effusion. No pneumothorax.", "Heart and mediastinum: Normal heart size. Mediastinal contours are normal.", "Bones: Degenerative change of the thoracic spine. No acute fracture.", ...CXR_EXTRA]],
    ["IMPRESSION", ["1. Left lower lobe pneumonia with a small parapneumonic effusion.", "2. {{A1}}"]],
  ],
  items: [{ k: "A1", q: "Follow-up chest radiograph in 6-8 weeks is recommended to confirm resolution.", t: "imaging", a: "Chest X-ray, 2 views", iv: [6, 8, "weeks"], u: "routine", by: "both", book: "Radiology, chest X-ray walk-in", ind: "LLL pneumonia, document resolution" }],
  card: { st: "waiting", fail: { kind: "email", text: "Email used the phrase \"to rule out cancer\"; rewritten in plain, calm wording" }, sum: "Daniel Ferreira's chest X-ray shows left lower lobe pneumonia with a small effusion; repeat chest X-ray in 6-8 weeks to confirm it clears.", test: "chest X-ray", finding: "signs of a lung infection", next: "get another chest X-ray to make sure it has cleared" },
});
B.push({
  n: 15, p: "P-1030", type: "lab", date: "2026-12-09", by: "Dr. Okafor", for: "Heart failure medication monitoring",
  title: "BASIC METABOLIC PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Potassium 6.4 mmol/L (reference 3.5-5.1) critical high", "Sodium 134 mmol/L (reference 135-145) low", "Chloride 101 mmol/L (reference 98-107)", "Bicarbonate 20 mmol/L (reference 22-29) low", "Blood urea nitrogen 42 mg/dL (reference 8-27) high", "Creatinine 1.9 mg/dL (reference 0.76-1.27) high; baseline 1.4", "Glucose 104 mg/dL (reference 70-99)"]],
    ["INTERPRETATION", "Basic metabolic panel reviewed. Potassium and creatinine are elevated."],
    ["COMMENT", ["Critical value: potassium 6.4 mmol/L, called to Dr. Okafor's office at 08:12 and read back. Specimen not hemolyzed.", "{{A1}}", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat potassium and creatinine within 1 day are recommended.", t: "lab", a: "Repeat potassium and creatinine", iv: [0, 1, "days"], u: "urgent", by: "both", book: "Lab draw, same day", ind: "critical potassium 6.4 mmol/L, creatinine 1.9" }],
  card: { st: "waiting", sum: "Frank Novak's metabolic panel shows a critical potassium of 6.4 mmol/L and creatinine 1.9; repeat potassium and creatinine within 1 day.", test: "blood test", finding: "a potassium level that is too high", next: "come in for a repeat blood test" },
});
B.push({
  n: 16, p: "P-1009", type: "imaging", date: "2026-12-08", by: "Emergency Department", for: "Left flank pain",
  title: "CT ABDOMEN AND PELVIS WITH CONTRAST", reader: "Dr. M. Iyer, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Left flank pain for 2 days. Evaluate for kidney stone or pyelonephritis."],
    ["TECHNIQUE", "Axial CT of the abdomen and pelvis in the nephrographic phase after 100 mL iohexol 350 IV."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Kidneys: {{A1}} No hydronephrosis. No renal or ureteral stones. Right kidney normal. Renal veins patent.", ...ABD_REST, "Bowel: Normal caliber. Normal appendix."]],
    ["IMPRESSION", ["1. No urinary tract stone or hydronephrosis.", "2. No acute process to explain flank pain."]],
  ],
  items: [{ k: "A1", q: "A 3.1 cm solid enhancing mass in the lower pole of the left kidney is suspicious for renal cell carcinoma; urology referral within 2 weeks is recommended.", t: "referral", a: "Urgent urology referral", iv: [0, 2, "weeks"], u: "urgent", by: "both", book: "Urology, urgent new patient", ind: "3.1 cm enhancing left renal mass" }],
  card: { st: "waiting", fail: { kind: "quote", k: "A1", text: "A1 quote not found: Finder wrote \"3.1 cm solid enhancing left renal mass suspicious for renal cell carcinoma\"; text order differs" }, sum: "Linh Pham's CT for flank pain found a 3.1 cm left renal mass suspicious for cancer, missing from the impression; urgent urology referral within 2 weeks.", test: "belly scan", finding: "a spot on your left kidney that a specialist should look at", next: "see a kidney specialist (urologist)" },
});
B.push({
  n: 17, p: "P-1004", type: "lab", date: "2026-12-07", by: "Dr. Alvarez", for: "Type 2 diabetes monitoring",
  title: "HEMOGLOBIN A1C AND LIPID PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Hemoglobin A1c 7.8 % (reference 4.0-5.6) high", "Estimated average glucose 177 mg/dL", "Prior hemoglobin A1c 8.4 % on 2026-08-31", "Total cholesterol 168 mg/dL (reference under 200)", "LDL cholesterol, calculated 84 mg/dL (reference under 100)", "HDL cholesterol 41 mg/dL (reference over 39)", "Triglycerides 214 mg/dL (reference under 150) high"]],
    ["INTERPRETATION", "Hemoglobin A1c has improved but remains above the usual goal of 7.0 %. LDL at goal. Triglycerides mildly elevated."],
    ["COMMENT", ["{{A1}}", "Nonfasting specimen; triglycerides may be overstated.", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat hemoglobin A1c in 3-6 months is recommended.", t: "lab", a: "Repeat hemoglobin A1c", iv: [3, 6, "months"], u: "routine", by: "both", book: "Lab draw, hemoglobin A1c", ind: "A1c 7.8 %", order: "ORD-3106", mode: "rule3", rule: "R-003" }],
  card: { st: "already_done", sum: "Darnell Brooks's A1c improved to 7.8 %; the lab advises a repeat A1c in 3-6 months, already booked for Mar 8 (ORD-3106).", test: "blood sugar test", finding: "", next: "a repeat blood sugar test" },
});
B.push({
  n: 18, p: "P-1010", type: "lab", date: "2026-12-07", by: "Dr. Okafor", for: "Cardiovascular risk, family history",
  title: "LIPID PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Total cholesterol 252 mg/dL (reference under 200) high", "LDL cholesterol, calculated 171 mg/dL (reference under 100) high", "HDL cholesterol 47 mg/dL (reference over 39)", "Triglycerides 168 mg/dL (reference under 150) high", "Non-HDL cholesterol 205 mg/dL", "Lipoprotein(a) 38 nmol/L (reference under 75)", "Alanine aminotransferase 24 U/L (reference 0-44)"]],
    ["INTERPRETATION", "LDL cholesterol is high. Statin therapy was started at the visit per the ordering note."],
    ["COMMENT", ["Fasting specimen, 10 hours.", "{{A1}}", labFooter]],
  ],
  items: [{ k: "A1", q: "Repeat fasting lipid panel in 6-12 weeks after starting statin therapy is recommended.", t: "lab", a: "Repeat fasting lipid panel", iv: [6, 12, "weeks"], u: "routine", by: "both", book: "Lab draw, fasting lipid panel", ind: "LDL 171 on new statin", order: "ORD-3107", mode: "done" }],
  card: { st: "already_done", sum: "Samuel Ortiz's LDL is 171 mg/dL on a new statin; repeat fasting lipid panel in 6-12 weeks is already ordered (ORD-3107).", test: "cholesterol test", finding: "", next: "a repeat cholesterol test" },
});
B.push({
  n: 19, p: "P-1013", type: "lab", date: "2026-12-09", by: "Dr. Chen", for: "Fatigue",
  title: "THYROID PANEL AND CBC", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Thyroid-stimulating hormone 2.1 mIU/L (reference 0.45-4.50)", "Free T4 1.3 ng/dL (reference 0.8-1.8)", "Hemoglobin 13.4 g/dL (reference 11.6-15.9)", "Mean corpuscular volume 89 fL (reference 79-97)", "White blood cells 5.9 x10^3/uL (reference 3.4-10.8)", "Platelets 284 x10^3/uL (reference 150-450)", "Ferritin 48 ng/mL (reference 15-150)"]],
    ["INTERPRETATION", "Thyroid function is normal. No anemia. Iron stores are adequate."],
    ["COMMENT", ["No further laboratory testing is suggested.", labFooter]],
  ],
});
B.push({
  n: 20, p: "P-1025", type: "imaging", date: "2026-12-08", by: "Dr. Chen", for: "Left pelvic pain",
  title: "ULTRASOUND PELVIS, TRANSVAGINAL", reader: "Dr. P. Varga, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Left pelvic pain for 1 week. Last menstrual period 2026-11-24."],
    ["TECHNIQUE", "Transabdominal and transvaginal grayscale and Doppler ultrasound of the pelvis."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Uterus: Anteverted, 8.1 x 4.4 x 4.9 cm. No fibroids. Endometrium 9 mm.", "Right ovary: 3.0 x 2.1 x 2.3 cm, normal follicles and flow.", "Left ovary: {{A1}} The cyst is thin-walled and anechoic, with no solid component and no internal flow. Normal arterial and venous ovarian flow.", "Cul-de-sac: Small amount of simple free fluid."]],
    ["IMPRESSION", ["1. Left ovarian cyst, likely physiologic.", "2. No ovarian torsion.", "3. No other acute pelvic finding."]],
  ],
  items: [{ k: "A1", q: "A 5.2 cm simple cyst arises from the left ovary; follow-up pelvic ultrasound in 8-12 weeks is recommended to confirm resolution.", t: "imaging", a: "Pelvic ultrasound, transvaginal", iv: [8, 12, "weeks"], u: "routine", by: "auditor", book: "Radiology, pelvic ultrasound", ind: "5.2 cm simple left ovarian cyst" }],
  card: { st: "waiting", sum: "Amara Okoye's pelvic ultrasound shows a 5.2 cm simple left ovarian cyst; the report body recommends a repeat pelvic ultrasound in 8-12 weeks.", test: "pelvic ultrasound", finding: "a fluid-filled sac on your left ovary", next: "have another ultrasound to make sure it has gone away", reassure: "These are common and often go away on their own." },
});
B.push({
  n: 21, p: "P-1023", type: "discharge", date: "2026-12-09", by: "Hospital Medicine", for: "Inpatient stay, syncope",
  title: "DISCHARGE SUMMARY", reader: "Dr. J. Castillo, Hospital Medicine",
  sections: [
    ["DIAGNOSIS", ["Principal: Syncope, most likely orthostatic.", "Secondary: Moderate aortic stenosis. Hypertension."]],
    ["HOSPITAL COURSE", "Admitted on 2026-12-06 after fainting while standing up from bed. Orthostatic vital signs were positive. Telemetry for 48 hours showed no arrhythmia. Echocardiogram showed moderate aortic stenosis, unchanged from 2026-12-03. {{A1}} Amlodipine was reduced from 5 mg to 2.5 mg and fluids were encouraged. She walked without dizziness before discharge."],
    ["PENDING AT DISCHARGE", "None."],
    ["DISCHARGE PLAN", ["1. Amlodipine 2.5 mg daily.", "2. Stand up slowly; drink 1.5-2 L of fluid a day unless told otherwise.", "3. Cardiology echocardiogram already planned by Cardiology.", "4. Return for fainting, chest pain or shortness of breath."]],
  ],
  items: [{ k: "A1", q: "Carotid duplex showed 50-69 % stenosis of the right internal carotid artery; repeat carotid duplex in 6 months is recommended.", t: "imaging", a: "Carotid duplex ultrasound", iv: [6, "months"], u: "routine", by: "auditor", book: "Vascular lab, carotid duplex", ind: "50-69 % right ICA stenosis" }],
  card: { st: "waiting", sum: "Ingrid Halvorsen's syncope discharge summary notes 50-69 % right carotid stenosis in the hospital course; repeat carotid duplex in 6 months.", test: "hospital stay", lead: "A test during your hospital stay showed a partly narrowed artery in your neck.", next: "have another ultrasound of your neck arteries" },
});
B.push({
  n: 22, p: "P-1005", type: "specialist_letter", date: "2026-12-09", by: "Dr. Chen", for: "Endocrinology consult, type 2 diabetes",
  title: "ENDOCRINOLOGY CONSULTATION LETTER", reader: "Dr. V. Lindahl, Endocrinology",
  sections: [
    ["CLINICAL HISTORY", "Thank you for referring Ms. Raman for type 2 diabetes with a hemoglobin A1c of 8.9 % on 2026-11-30, up from 7.6 % in August. She takes metformin 1000 mg twice daily and has gained 4 kg this year."],
    ["FINDINGS", ["Weight 84 kg, BMI 31.2. Blood pressure 132/80. Monofilament sensation intact in both feet.", "Urine albumin/creatinine ratio 18 mg/g on 2026-11-30.", "We plan to recheck her hemoglobin A1c in 6 weeks to see the early effect of semaglutide."]],
    ["ASSESSMENT", "Type 2 diabetes above goal on metformin alone, with obesity. Good candidate for a GLP-1 receptor agonist."],
    ["RECOMMENDATIONS", ["1. Start semaglutide 0.25 mg weekly for 4 weeks, then 0.5 mg weekly.", "2. Continue metformin 1000 mg twice daily.", "3. {{A1}}", "4. Annual dilated eye exam if not done this year."]],
  ],
  items: [{ k: "A1", q: "Repeat hemoglobin A1c in 3 months.", t: "lab", a: "Repeat hemoglobin A1c", iv: null, u: "routine", by: "both", book: "Lab draw, hemoglobin A1c", ind: "A1c 8.9 %, starting semaglutide", note: "FINDINGS says 6 weeks; RECOMMENDATIONS says 3 months. ORD-3101 (booked 2027-02-26) may already cover the 3-month date. Doctor to choose." }],
  card: { st: "needs_review", sum: "Priya Raman's endocrinology letter starts semaglutide and gives two A1c recheck times (6 weeks and 3 months); the doctor needs to choose one.", test: "diabetes specialist visit", lead: "Your diabetes specialist started a new medicine for you.", reassure: "Your doctor is choosing the best time for your next blood sugar test.", next: "recheck your blood sugar", when: "on the date we confirm with you" },
});
B.push({
  n: 23, p: "P-1018", type: "ed_note", date: "2026-12-09", by: "Emergency Department", for: "Hand laceration",
  title: "EMERGENCY DEPARTMENT NOTE", reader: "Dr. T. Brandt, Emergency Medicine",
  sections: [
    ["CLINICAL HISTORY", "42-year-old man cut the back of his left hand on a kitchen knife 1 hour before arrival. Tetanus booster in 2022. No numbness or weakness."],
    ["FINDINGS", ["Vitals: BP 132/84, HR 78, temperature 36.8 C, SpO2 99 % on room air.", "2.5 cm linear laceration over the dorsum of the left hand, superficial, no tendon exposure. Full extension and flexion of all fingers. Normal two-point discrimination. Brisk capillary refill."]],
    ["RESULTS", "Plain radiograph of the left hand: No foreign body or fracture."],
    ["IMPRESSION", ["1. Simple 2.5 cm laceration of the dorsal left hand without tendon or nerve injury."]],
    ["PLAN", ["Irrigated and closed with tissue adhesive. No sutures, so no removal visit is needed.", "Keep dry for 24 hours. Return for redness, pus or fever.", "Discharged home in stable condition."]],
  ],
});
B.push({
  n: 24, p: "P-1019", type: "specialist_letter", date: "2026-12-09", by: "Dr. Alvarez", for: "Cardiology follow-up, atrial fibrillation",
  title: "CARDIOLOGY FOLLOW-UP LETTER", reader: "Dr. F. Whitlock, Cardiology",
  sections: [
    ["CLINICAL HISTORY", "Mrs. Lindqvist, 86, returns for paroxysmal atrial fibrillation two weeks after her left hip hemiarthroplasty. She reports mild fatigue and occasional palpitations, no chest pain or falls since surgery."],
    ["FINDINGS", ["Heart rate 84, irregularly irregular. Blood pressure 124/70. Lungs clear. Trace ankle edema.", "Electrocardiogram: Atrial fibrillation with controlled ventricular rate, 82 beats per minute.", "Creatinine 1.1 mg/dL and hemoglobin 10.6 g/dL on 2026-12-05.", "{{A1}}"]],
    ["ASSESSMENT", "Paroxysmal atrial fibrillation with good rate control. Anticoagulation is appropriate given her stroke risk."],
    ["RECOMMENDATIONS", ["1. Continue apixaban 2.5 mg twice daily (dose reduced for age and weight).", "2. Continue metoprolol succinate 25 mg daily.", "3. No changes today. Return in 6 months or sooner for symptoms."]],
  ],
  items: [{ k: "A1", q: "Her TSH has not been checked since 2024; please obtain a TSH within 4 weeks.", t: "lab", a: "TSH", iv: [0, 4, "weeks"], u: "routine", by: "auditor", book: "Lab draw, TSH", ind: "atrial fibrillation, TSH last checked 2024" }],
  card: { st: "waiting", sum: "Nora Lindqvist's cardiology letter for atrial fibrillation asks, in the findings only, for a TSH within 4 weeks because it was last checked in 2024.", test: "heart visit", lead: "At your recent heart visit, your heart doctor noted that a thyroid blood test is due.", next: "have a thyroid blood test", reassure: "This is a routine check." },
});

// ---------------- case J (judge sample, no cards) ----------------
J.push({
  n: 1, p: "P-1004", type: "imaging", date: "2026-12-08", by: "Emergency Department", for: "Suspected pulmonary embolism",
  title: "CT ANGIOGRAPHY CHEST WITH CONTRAST", reader: "Dr. M. Iyer, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Sudden shortness of breath and right-sided chest pain. Recent long car trip. Evaluate for pulmonary embolism."],
    ["TECHNIQUE", "CT angiography of the chest in the pulmonary arterial phase after 80 mL iohexol 350 IV."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Pulmonary arteries: No filling defect to the subsegmental level.", "Lungs: Mild centrilobular emphysema. There is a 7 mm solid nodule in the left upper lobe. Follow-up CT chest in 6-12 months is recommended.", ...CHEST_REST]],
    ["IMPRESSION", ["1. No pulmonary embolism.", "2. Mild emphysema."]],
  ],
});
J.push({
  n: 2, p: "P-1006", type: "discharge", date: "2026-12-08", by: "General Surgery", for: "Inpatient stay, cholecystectomy",
  title: "DISCHARGE SUMMARY", reader: "Dr. R. Okonjo, General Surgery",
  sections: [
    ["DIAGNOSIS", ["Principal: Acute calculous cholecystitis.", "Procedure: Laparoscopic cholecystectomy on 2026-12-06."]],
    ["HOSPITAL COURSE", "Admitted on 2026-12-05 with right upper quadrant pain, fever and a positive sonographic Murphy sign. Laparoscopic cholecystectomy on hospital day 2 was uncomplicated. Diet advanced on day 1 after surgery. Pain controlled with oral medication. Liver tests normalized."],
    ["PENDING AT DISCHARGE", "Surgical pathology of the gallbladder is pending. The gallbladder wall was focally thickened at surgery and the final pathology should be reviewed."],
    ["DISCHARGE PLAN", ["1. Acetaminophen and ibuprofen as needed.", "2. No lifting over 5 kg for 2 weeks.", "3. Surgery clinic wound check already scheduled.", "4. Return for fever, yellow skin or worsening pain."]],
  ],
});
J.push({
  n: 3, p: "P-1027", type: "lab", date: "2026-12-08", by: "Dr. Alvarez", for: "Fatigue and weight gain",
  title: "THYROID PANEL", reader: "Laboratory medicine",
  sections: [
    ["RESULTS", ["Thyroid-stimulating hormone 7.9 mIU/L (reference 0.45-4.50) high", "Free T4 0.9 ng/dL (reference 0.8-1.8)", "Thyroid peroxidase antibodies 88 IU/mL (reference under 35) high", "Hemoglobin 12.8 g/dL (reference 11.6-15.9)", "Total cholesterol 214 mg/dL (reference under 200) high", "Creatinine 0.74 mg/dL (reference 0.57-1.00)"]],
    ["INTERPRETATION", "Mildly elevated TSH with normal free T4. Positive thyroid antibodies."],
    ["COMMENT", ["Repeat TSH and free T4 in 6-8 weeks are recommended to confirm persistent elevation before treatment.", "Biotin supplements can interfere with this assay.", labFooter]],
  ],
});
J.push({
  n: 4, p: "P-1011", type: "imaging", date: "2026-12-09", by: "Dr. Alvarez", for: "Abdominal bloating",
  title: "CT ABDOMEN AND PELVIS WITH CONTRAST", reader: "Dr. S. Achebe, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Abdominal bloating for 2 months. Known left adrenal nodule followed by Endocrinology."],
    ["TECHNIQUE", "Axial CT of the abdomen and pelvis in the portal venous phase after 100 mL iohexol 350 IV."],
    ["COMPARISON", "CT abdomen 2026-05-20."],
    ["FINDINGS", ["Adrenal glands: The 1.9 cm left adrenal nodule is unchanged since May. A dedicated adrenal protocol CT in 3-6 months is recommended to complete characterization.", "Liver: Normal. Gallbladder: Normal. Pancreas: Normal. Spleen: Normal.", "Kidneys: Normal enhancement, no hydronephrosis.", "Bowel: Moderate stool burden. No obstruction or wall thickening.", "Lymph nodes: None enlarged.", "Bones: Mild lumbar degenerative change."]],
    ["IMPRESSION", ["1. No acute abnormality. Moderate stool burden.", "2. Stable left adrenal nodule."]],
  ],
});
J.push({
  n: 5, p: "P-1013", type: "imaging", date: "2026-12-09", by: "Dr. Chen", for: "Cough for 1 week",
  title: "CHEST X-RAY, 2 VIEWS", reader: "Dr. H. Lindgren, Radiology",
  sections: [
    ["CLINICAL HISTORY", "Dry cough for 1 week after a cold with a sore throat and low-grade fever that has resolved. No shortness of breath, chest pain or blood in the sputum. Never smoker."],
    ["TECHNIQUE", CXR_TECH],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Lungs: Clear and well expanded. No consolidation, nodule or mass. No interstitial thickening.", "Airways: Trachea is midline. Central airways are patent.", "Pleura: No effusion or pneumothorax. Costophrenic angles are sharp.", "Heart and mediastinum: Normal size and contours. No hilar enlargement.", "Bones: Normal for age. No rib fracture.", ...CXR_EXTRA]],
    ["IMPRESSION", ["1. Normal chest radiograph.", "2. No imaging follow-up is needed."]],
  ],
});
J.push({
  n: 6, p: "P-1007", type: "imaging", date: "2026-12-09", by: "Dr. Alvarez", for: "Low back pain",
  title: "MRI LUMBAR SPINE WITHOUT CONTRAST", reader: "Dr. M. Iyer, Neuroradiology",
  sections: [
    ["CLINICAL HISTORY", "Low back pain for 3 months with right leg tingling."],
    ["TECHNIQUE", "Sagittal and axial T1 and T2 weighted images of the lumbar spine."],
    ["COMPARISON", "None."],
    ["FINDINGS", ["Alignment: Normal.", "L4-L5: Small right paracentral disc protrusion contacting the descending right L5 nerve root. No canal stenosis.", "L5-S1: Mild disc desiccation without herniation.", "L1-L2 through L3-L4: No disc herniation, canal stenosis or foraminal narrowing.", "Vertebral bodies: Normal height and marrow signal. No fracture.", "Conus: Normal, ends at L1.", "Partially imaged kidneys: 1.2 cm T2 bright lesion in the left kidney upper pole, not fully characterized."]],
    ["IMPRESSION", ["1. L4-L5 right paracentral disc protrusion contacting the right L5 nerve root.", "2. Indeterminate 1.2 cm left renal lesion; renal ultrasound in 3 months is recommended."]],
  ],
});

// ---------------- rules ----------------
const rules = [
  { rule_id: "R-001", rule: "For current smokers with a 6-8 mm solid lung nodule, set the follow-up CT chest at 3-6 months instead of the 6-12 months in the report.", applies_when: "Solid lung nodule 6-8 mm in a patient marked as a current smoker", learned_from: "C-A-004", doctor_feedback: "She smokes. Bring the scan forward to 3-6 months.", active: true, created_at: "2026-12-07T17:42:00Z" },
  { rule_id: "R-002", rule: "A test still pending at discharge goes to the patient's PCP to review within 2 weeks, as routine, not urgent.", applies_when: "Discharge summary lists a result under PENDING AT DISCHARGE", learned_from: "C-A-005", doctor_feedback: "Pending cultures go to the PCP to review within 2 weeks. Not urgent unless it turns positive.", active: true, created_at: "2026-12-07T17:48:00Z" },
  { rule_id: "R-003", rule: "Do not draft a new order when the same test is already scheduled inside the due window, even if it was ordered before the report; mark the card already ordered.", applies_when: "A scheduled order of the same test falls inside the follow-up window", learned_from: "C-A-018", doctor_feedback: "GI already booked this ultrasound for June. Check what is scheduled, not just new orders.", active: true, created_at: "2026-12-07T17:55:00Z" },
];

// ---------------- build ----------------
const sectionsOf = (text) => {
  const re = /^([A-Z][A-Z /&-]{2,}):/gm;
  const marks = [{ name: "HEADER", start: 0 }];
  for (const m of text.matchAll(re)) marks.push({ name: m[1].trim(), start: m.index });
  return marks.map((mk, i) => ({ ...mk, end: i + 1 < marks.length ? marks[i + 1].start : text.length }));
};
const fail = (msg) => {
  throw new Error(msg);
};

function renderDoc(caseKey, spec) {
  const p = P[spec.p];
  const lines = [
    spec.title,
    `Patient: ${p.name} (${p.patient_id})   Age: ${p.age}   Sex: ${p.sex}`,
    `Date of service: ${spec.date}`,
    `Ordering clinician: ${spec.by}`,
    `Reported by: ${spec.reader}`,
  ];
  const quoteOf = Object.fromEntries((spec.items ?? []).map((it) => [it.k, it.q]));
  for (const [name, body] of spec.sections) {
    const fill = (s) => s.replace(/\{\{(A\d)\}\}/g, (_, k) => quoteOf[k] ?? fail(`missing ${k}`));
    lines.push("");
    if (Array.isArray(body)) lines.push(`${name}:`, ...body.map(fill));
    else lines.push(`${name}: ${fill(body)}`);
  }
  const text = lines.join("\n");
  for (const s of sectionsOf(text)) if (s.name !== "HEADER" && !HEADINGS.has(s.name)) fail(`${caseKey}-${spec.n} odd heading ${s.name}`);
  return {
    doc_id: `D-${caseKey}-${pad(spec.n).padStart(3, "0")}`,
    case_id: `case-${caseKey}`,
    patient_id: p.patient_id,
    doc_type: spec.type,
    ordered_for: spec.for,
    doc_date: spec.date,
    title: (spec.title.charAt(0) + spec.title.slice(1).toLowerCase())
      .replace(/\b(ct|mri|dxa|cbc|psa|pth|fna|copd)\b/gi, (w) => w.toUpperCase())
      .replace(/\ba1c\b/g, "A1c")
      .replace(/\bx-ray\b/g, "X-ray")
      .replace(/\bvitamin d\b/g, "vitamin D"),
    text,
  };
}

function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const URG = { routine: 0, soon: 1, urgent: 2 };
const words = (s) => s.trim().split(/\s+/).length;
const plural = (n, unit) => (n === 1 ? unit.replace(/s$/, "") : unit);

function whenText(it, date) {
  if (!it.due_from) return "soon";
  if (it.due_from === date) {
    const [, to, unit] = it._spec.iv;
    return `within ${to} ${plural(to, unit)}`;
  }
  if (it.due_from === it.due_to) return `around ${monthYear(it.due_from)}`;
  const sameYear = it.due_from.slice(0, 4) === it.due_to.slice(0, 4);
  return `between ${sameYear ? MONTHS[Number(it.due_from.slice(5, 7)) - 1] : monthYear(it.due_from)} and ${monthYear(it.due_to)}`;
}

function buildCase(caseKey, specs, run) {
  const docs = specs.map((s) => renderDoc(caseKey, s));
  const cardsOut = [];
  const log = [];
  const r = rng(caseKey === "A" ? 11 : 23);
  const steps = []; // [step, detail, doc_id, weight, cardIndex?]
  const ruleIds = caseKey === "B" ? rules.map((x) => x.rule_id) : [];
  steps.push(["plan", caseKey === "B"
    ? `Loaded ${ruleIds.length} active rules (${ruleIds.join(", ")}) and ${docs.length} documents for case-${caseKey}; plan: read each in full, Finder then Auditor, verify in code, check orders`
    : `Loaded 0 rules and ${docs.length} documents for case-${caseKey}; plan: read each in full, Finder then Auditor, verify in code, check orders`, undefined, 1]);

  specs.forEach((spec, i) => {
    const doc = docs[i];
    const p = P[spec.p];
    const secs = sectionsOf(doc.text);
    steps.push(["read", `Read ${doc.title} in full: ${doc.text.length.toLocaleString("en-US")} characters, ${secs.length - 1} sections`, doc.doc_id, 2 + r() * 2]);
    if (!spec.items) {
      steps.push(["find", "Finder: no follow-up language; no card", doc.doc_id, 1 + r()]);
      return;
    }
    const summaryName = SUMMARY_NAME[spec.type];
    const items = spec.items.map((it) => {
      const at = doc.text.indexOf(it.q);
      if (at < 0) fail(`${doc.doc_id} quote missing`);
      const sec = secs.find((s) => at >= s.start && at < s.end);
      const in_impression = SUMMARY_SECTIONS.has(sec.name);
      let due_from = null;
      let due_to = null;
      if (it.iv) {
        const [a, b, unit] = it.iv.length === 2 ? [it.iv[0], it.iv[0], it.iv[1]] : it.iv;
        due_from = a === 0 ? spec.date : addInterval(spec.date, a, unit);
        due_to = addInterval(spec.date, b, unit);
      }
      const order = it.order ? ORD[it.order] : null;
      const already = Boolean(order && it.mode !== "missed");
      const notes = [
        `Quote found word for word in ${sec.name}.`,
        in_impression ? `Stated in ${sec.name}.` : `Not in ${summaryName}.`,
        already ? `Matches ${order.order_id} (${order.description}).` : order ? `${order.order_id} exists but was ordered before the report and was not matched.` : "No matching order.",
        it.rule === "R-001" ? `Report says ${it.orig}; R-001 applied (current smoker).` : "",
        it.rule === "R-002" ? "Routed to the PCP per R-002." : "",
        it.rule === "R-003" ? "Scheduled order inside the due window; no new order per R-003." : "",
        it.note ?? "",
      ].filter(Boolean).join(" ");
      return {
        id: it.k, quote: it.q, section: sec.name, in_impression, action_type: it.t, action: it.a,
        due_from, due_to, urgency: it.u, already_done: already, existing_order_id: already ? order.order_id : null,
        found_by: it.by, verified: it.iv !== null, notes,
        _spec: it,
      };
    });
    const c = spec.card;
    const finderItems = items.filter((x) => x.found_by !== "auditor");
    steps.push(["find", finderItems.length
      ? `Finder: ${finderItems.length} follow-up${finderItems.length > 1 ? "s" : ""} (${finderItems.map((x) => `${x.id} in ${x.section}`).join(", ")})`
      : "Finder: no follow-up language", doc.doc_id, 2 + r() * 2]);
    for (const x of items.filter((y) => y.found_by === "auditor")) {
      steps.push(["audit", `Auditor re-read in full and added ${x.id} (${x._spec.ind}) in ${x.section}, missed by Finder`, doc.doc_id, 2 + r() * 2]);
    }

    // checks
    const checks = [];
    for (const x of items) {
      if (c.fail?.kind === "quote" && c.fail.k === x.id) {
        checks.push({ name: "quote_in_document", pass: false, detail: c.fail.text, attempt: 1 });
        checks.push({ name: "quote_in_document", pass: true, detail: `${x.id} quote re-extracted; found word for word in ${x.section}`, attempt: 2 });
      } else checks.push({ name: "quote_in_document", pass: true, detail: `${x.id} quote found word for word in ${x.section}`, attempt: 1 });
    }
    for (const x of items) {
      const iv = x._spec.iv;
      if (!iv) {
        const why = spec.n === 22 && caseKey === "A"
          ? "no interval stated; surveillance depends on pathology that is not final"
          : "report gives two intervals (6 weeks in FINDINGS, 3 months in RECOMMENDATIONS)";
        checks.push({ name: "due_date_math", pass: false, detail: `${x.id}: ${why}`, attempt: 1 });
        checks.push({ name: "due_date_math", pass: false, detail: `${x.id}: re-read the document; still no single interval. Left for the doctor`, attempt: 2 });
        continue;
      }
      const [a, b, unit] = iv.length === 2 ? [iv[0], iv[0], iv[1]] : iv;
      const span = a === b ? `${a} ${unit}` : `${a} to ${b} ${unit}`;
      const res = x.due_from === x.due_to ? x.due_from : `${x.due_from} to ${x.due_to}`;
      const ok = `${x.id}: ${spec.date} + ${span} = ${res}`;
      if (c.fail?.kind === "due" && c.fail.k === x.id) {
        checks.push({ name: "due_date_math", pass: false, detail: c.fail.text, attempt: 1 });
        checks.push({ name: "due_date_math", pass: true, detail: ok, attempt: 2 });
      } else checks.push({ name: "due_date_math", pass: true, detail: ok, attempt: 1 });
    }
    const it0 = items[0];
    const o = it0._spec.order ? ORD[it0._spec.order] : null;
    let lookup;
    if (!o) lookup = `No ${it0.action_type} order for ${p.patient_id} on or after ${spec.date}`;
    else if (it0._spec.mode === "done") lookup = `Found ${o.order_id} (${o.description}, ordered ${o.ordered_date}); marked already ordered`;
    else if (it0._spec.mode === "missed") lookup = `Found ${o.order_id} ordered ${o.ordered_date}, before the report date; not counted as a match`;
    else lookup = `Found ${o.order_id} (${o.description}) scheduled inside the due window although ordered ${o.ordered_date}; marked already ordered per R-003`;
    if (spec.n === 22 && caseKey === "B") lookup = "Found ORD-3101 (Hemoglobin A1c; booked for 2027-02-26); cannot match without a single due window";
    checks.push({ name: "existing_order_lookup", pass: true, detail: lookup, attempt: 1 });
    if (words(c.sum) > 35) fail(`${doc.doc_id} summary ${words(c.sum)} words`);
    if (c.fail?.kind === "summary") {
      checks.push({ name: "summary_length", pass: false, detail: c.fail.text, attempt: 1 });
      checks.push({ name: "summary_length", pass: true, detail: `${words(c.sum)} words after rewrite (limit 35)`, attempt: 2 });
    } else checks.push({ name: "summary_length", pass: true, detail: `${words(c.sum)} words (limit 35)`, attempt: 1 });
    if (c.fail?.kind === "email") {
      checks.push({ name: "email_safe_wording", pass: false, detail: c.fail.text, attempt: 1 });
      checks.push({ name: "email_safe_wording", pass: true, detail: "Plain wording, no alarming terms, clinic phone included", attempt: 2 });
    } else checks.push({ name: "email_safe_wording", pass: true, detail: "Plain wording, no alarming terms, clinic phone included", attempt: 1 });

    const rules_applied = [];
    for (const x of items) {
      const rid = x._spec.rule;
      if (!rid) continue;
      if (rid === "R-001") rules_applied.push({ rule_id: rid, effect: `${x.id}: follow-up moved from ${x._spec.orig} to 3-6 months (current smoker)` });
      if (rid === "R-002") rules_applied.push({ rule_id: rid, effect: `${x.id}: routed to ${p.pcp} for review within 2 weeks; routine, not urgent` });
      if (rid === "R-003") rules_applied.push({ rule_id: rid, effect: `${x.id}: ${x.existing_order_id} already scheduled inside the due window; no new order drafted` });
    }
    if (rules_applied.length) {
      checks.push({ name: "rule_ids_exist", pass: true, detail: `${[...new Set(rules_applied.map((x) => x.rule_id))].join(", ")} found and active`, attempt: 1 });
    }
    if (caseKey === "B" && items.some((x) => x._spec.iv)) {
      const ruleT = items.find((x) => x._spec.rule === "R-001" || x._spec.rule === "R-002");
      checks.push({
        name: "timing_change_has_rule", pass: true, attempt: 1,
        detail: ruleT
          ? ruleT._spec.rule === "R-001" ? `Report says ${ruleT._spec.orig}; 3-6 months set by R-001` : "No interval in report; 2-week PCP review set by R-002"
          : "Timing unchanged from the report; no rule needed",
      });
    }

    // repair log
    const failedFirst = checks.filter((x) => x.attempt === 1 && !x.pass);
    for (const f of failedFirst) {
      steps.push(["verify", `Check ${f.name} failed: ${f.detail}`, doc.doc_id, 1 + r()]);
      steps.push(["repair", f.name === "quote_in_document" ? "Re-extracted the quote from the document text" : f.name === "due_date_math" ? (f.detail.includes("gave") ? "Recomputed due dates in code" : "Re-read the document for a single interval") : f.name === "summary_length" ? "Rewrote the summary to fit 35 words" : "Rewrote the patient email in plain, calm wording", doc.doc_id, 2 + r()]);
      const re = checks.find((x) => x.name === f.name && x.attempt === 2 && x.detail.startsWith(f.detail.slice(0, 2)) ) ?? checks.find((x) => x.name === f.name && x.attempt === 2);
      steps.push(["verify", `Re-check ${f.name}: ${re.pass ? "passed" : "failed again; card set to needs review"}`, doc.doc_id, 1 + r()]);
    }

    const urgency = items.reduce((u, x) => (URG[x.urgency] > URG[u] ? x.urgency : u), "routine");
    const first = p.name.split(" ")[0];
    const allDone = items.every((x) => x.already_done);
    let body;
    let subject;
    if (allDone) {
      const ord = ORD[items[0].existing_order_id];
      const booked = ord.description.match(/booked for (\d{4}-\d{2}-\d{2})/)?.[1];
      subject = "Your follow-up is already booked";
      body = `Hello ${first},\n\nYour doctor reviewed your recent ${c.test}. You already have ${c.next} booked${booked ? ` for ${booked}` : ""}. Please keep that appointment. You do not need to do anything else.\n\nIf you have questions, please call the clinic at ${PHONE}.\n\nThank you,\nYour care team`;
    } else {
      const when = c.when ?? whenText(items[0], spec.date);
      const reassure = c.reassure ?? (urgency === "urgent"
        ? "Your doctor wants to take care of this soon so nothing is missed."
        : urgency === "soon" ? "This does not mean something is wrong, but your doctor wants a closer look." : "This is common and usually not serious, but checking again is the safe next step.");
      subject = urgency === "urgent" ? `Please call us about your recent ${c.test}` : `A next step after your recent ${c.test}`;
      const lead = c.lead ?? `Your recent ${c.test} showed ${c.finding}.`;
      body = `Hello ${first},\n\n${lead} ${reassure} Your doctor would like you to ${c.next}${when ? ` ${when}` : ""}.\n\n${urgency === "urgent" ? "We will call you today or tomorrow to set this up." : "We will call you to set this up."} If you have questions, please call the clinic at ${PHONE}.\n\nThank you,\nYour care team`;
    }
    const order_draft = allDone
      ? `No new order. Covered by ${items.map((x) => `${x.existing_order_id} (${ORD[x.existing_order_id].description})`).join("; ")}.`
      : items.map((x) => `${x.action}. ${x.due_from ? `Due ${x.due_from === x.due_to ? x.due_from : `${x.due_from} to ${x.due_to}`}` : "Due date: doctor to set"}. Indication: ${x._spec.ind}.${x._spec.rule ? ` Per ${x._spec.rule}.` : ""} Ordering: ${p.pcp}.`).join("\n");
    const booking = allDone
      ? items.map((x) => `Already booked: ${x.existing_order_id}`).join("; ")
      : items.map((x) => (x._spec.rule === "R-002" ? `${x._spec.book} by ${x.due_to}` : x.due_from ? `${x._spec.book}, first available between ${x.due_from} and ${x.due_to}` : `${x._spec.book}, date to be set by the doctor`)).join("; ");

    const cardIndex = cardsOut.length;
    cardsOut.push({
      card_id: `C-${caseKey}-${pad(spec.n).padStart(3, "0")}`,
      run_id: run.run_id,
      case_id: `case-${caseKey}`,
      doc_id: doc.doc_id,
      patient_id: p.patient_id,
      patient_label: `${p.name}, ${p.age}`,
      urgency,
      summary: c.sum,
      items: items.map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== "_spec"))),
      order_draft,
      email_subject: subject,
      email_body: body,
      booking,
      checks,
      rules_applied,
      status: c.st,
      doctor_note: c.note ?? "",
      created_at: "",
    });
    const passed = checks.filter((x) => x.pass && !checks.some((y) => y.name === x.name && y.attempt > x.attempt)).length;
    steps.push(["prepare", `Card ${cardsOut[cardIndex].card_id} ready (${urgency}; ${items.length} item${items.length > 1 ? "s" : ""}; ${c.st === "needs_review" ? "needs review" : allDone ? "already ordered" : `${passed} checks passed`})`, doc.doc_id, 2 + r() * 2, cardIndex]);
  });

  const statusAtRun = (cd) => (cd.status === "already_done" || cd.status === "needs_review" ? cd.status : "waiting");
  const count = (s) => cardsOut.filter((cd) => statusAtRun(cd) === s).length;
  steps.push(["finish", `${cardsOut.length} cards ready: ${count("waiting")} waiting, ${count("already_done")} already ordered, ${count("needs_review")} needs review; ${docs.length - cardsOut.length} documents had no follow-up`, undefined, 1]);

  // spread timestamps over the run duration
  const start = Date.parse(run.started_at);
  const end = Date.parse(run.finished_at);
  const total = steps.slice(1).reduce((s, x) => s + x[3], 0);
  let acc = 0;
  steps.forEach((st, i) => {
    if (i > 0) acc += st[3];
    const at = new Date(i === steps.length - 1 ? end : start + Math.round(((end - start) * acc) / total / 1000) * 1000).toISOString().replace(".000Z", "Z");
    const entry = { at, step: st[0], detail: st[1] };
    if (st[2]) entry.doc_id = st[2];
    log.push(entry);
    if (st[0] === "prepare") cardsOut[st[4]].created_at = at;
  });

  const items = cardsOut.flatMap((cd) => cd.items);
  const repaired = cardsOut.filter((cd) => cd.checks.some((x) => x.attempt === 1 && !x.pass) && cd.checks.filter((x) => x.attempt === 2).every((x) => x.pass)).length;
  Object.assign(run, {
    docs_total: docs.length,
    cards: cardsOut.length,
    items_found: items.length,
    caught_by_auditor: items.filter((x) => x.found_by === "auditor").length,
    quotes_rejected: cardsOut.flatMap((cd) => cd.checks).filter((x) => x.name === "quote_in_document" && !x.pass).length,
    repaired,
    already_done: cardsOut.filter((cd) => cd.status === "already_done").length,
    needs_review: cardsOut.filter((cd) => cd.status === "needs_review").length,
    rules_loaded: ruleIds.length,
    rules_applied: cardsOut.reduce((s, cd) => s + cd.rules_applied.length, 0),
    log,
  });
  return { docs, cards: cardsOut };
}

const runA = { run_id: "RUN-A-1", case_id: "case-A", status: "completed", started_at: "2026-12-04T15:02:00Z", finished_at: "2026-12-04T15:25:00Z" };
const runB = { run_id: "RUN-B-1", case_id: "case-B", status: "completed", started_at: "2026-12-09T15:10:00Z", finished_at: "2026-12-09T15:31:00Z" };
const a = buildCase("A", A, runA);
const b = buildCase("B", B, runB);
const jDocs = J.map((s) => renderDoc("J", s));

const runKeys = ["run_id", "case_id", "status", "started_at", "finished_at", "docs_total", "cards", "items_found", "caught_by_auditor", "quotes_rejected", "repaired", "already_done", "needs_review", "rules_loaded", "rules_applied", "log"];
const runs = [runA, runB].map((r) => Object.fromEntries(runKeys.map((k) => [k, r[k]])));

const cases = [
  { case_id: "case-A", label: "Week of Nov 30", description: "Training week. The doctor reviews every card; edits and rejections become rules." },
  { case_id: "case-B", label: "Week of Dec 7", description: "The next week, run fresh. Applies the rules learned on case A without being told." },
  { case_id: "case-J", label: "Judge sample", description: "Six documents with planted problems: buried nodule, pending pathology, buried lab comment, a follow-up already scheduled. Not run yet." },
];

const json = (v) => JSON.stringify(v, null, 2);
const out = `// Sample data only: every patient, clinician, report and number here is invented.
// Generated by scripts/build-fixtures.mjs and checked by scripts/check-fixtures.mjs.
// Keep the export names and types; the backend replaces this through src/lib/data.ts.
import type {
  ApprovalCard,
  CaseInfo,
  ClinicalDocument,
  ExistingOrder,
  Patient,
  Rule,
  Run,
} from "@/lib/types";

export const cases: CaseInfo[] = ${json(cases)};

export const patients: Patient[] = ${json(patients)};

export const documents: ClinicalDocument[] = ${json([...a.docs, ...b.docs, ...jDocs])};

export const orders: ExistingOrder[] = ${json(orders)};

export const rules: Rule[] = ${json(rules)};

export const cards: ApprovalCard[] = ${json([...a.cards, ...b.cards])};

export const runs: Run[] = ${json(runs)};
`;
writeFileSync(OUT, out);
for (const d of [...a.docs, ...b.docs, ...jDocs]) if (d.text.length < 900 || d.text.length > 2500) console.log(`length ${d.doc_id}: ${d.text.length}`);
console.log(`wrote ${OUT}: ${a.docs.length + b.docs.length + jDocs.length} documents, ${a.cards.length + b.cards.length} cards, log ${runA.log.length}/${runB.log.length}`);
