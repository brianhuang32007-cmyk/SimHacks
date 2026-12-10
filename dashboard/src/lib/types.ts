// Shapes shared by every screen. They mirror the Sim tables in docs/contract.md, so the
// backend can replace the sample data in src/data/ without changing any component.

export type Urgency = "urgent" | "soon" | "routine";

export type CardStatus =
  | "waiting"
  | "approved"
  | "edited"
  | "rejected"
  | "already_done"
  | "needs_review";

export type DocType =
  | "imaging"
  | "lab"
  | "pathology"
  | "discharge"
  | "specialist_letter"
  | "ed_note";

export type ActionType = "imaging" | "lab" | "biopsy" | "referral" | "medication" | "other";

export interface Patient {
  patient_id: string;
  name: string;
  age: number;
  sex: "F" | "M";
  smoker: boolean;
  pcp: string;
}

export interface ClinicalDocument {
  doc_id: string;
  case_id: string;
  patient_id: string;
  doc_type: DocType;
  ordered_for: string;
  doc_date: string; // YYYY-MM-DD
  title: string;
  text: string; // full document; sections start with an ALL CAPS heading and a colon
}

export interface ExistingOrder {
  order_id: string;
  patient_id: string;
  order_type: ActionType;
  description: string;
  ordered_date: string;
  status: "scheduled" | "completed";
}

export interface ActionItem {
  id: string;
  quote: string; // appears word for word in the document text
  section: string;
  in_impression: boolean; // false = buried: not in the summary the doctor reads
  action_type: ActionType;
  action: string;
  due_from: string | null;
  due_to: string | null;
  urgency: Urgency;
  already_done: boolean;
  existing_order_id: string | null;
  found_by: "finder" | "auditor" | "both";
  verified: boolean;
  notes: string;
}

export interface CheckResult {
  name:
    | "quote_in_document"
    | "due_date_math"
    | "existing_order_lookup"
    | "summary_length"
    | "email_safe_wording"
    | "rule_ids_exist"
    | "timing_change_has_rule";
  pass: boolean;
  detail: string;
  attempt: 1 | 2; // 2 = re-check after the agent repaired its own output
}

export interface RuleApplied {
  rule_id: string;
  effect: string;
}

export interface ApprovalCard {
  card_id: string;
  run_id: string;
  case_id: string;
  doc_id: string;
  patient_id: string;
  patient_label: string; // "Maria Lopez, 58"
  urgency: Urgency;
  summary: string; // one sentence, at most 35 words
  items: ActionItem[];
  order_draft: string;
  email_subject: string;
  email_body: string;
  booking: string;
  checks: CheckResult[];
  rules_applied: RuleApplied[];
  status: CardStatus;
  doctor_note: string;
  created_at: string; // ISO
  labels?: string[]; // label ids the doctor applied (Gmail-style), see Label
}

export interface RunLogEntry {
  at: string; // ISO
  step: "plan" | "read" | "find" | "audit" | "verify" | "repair" | "prepare" | "learn" | "finish";
  detail: string;
  doc_id?: string;
}

export interface Run {
  run_id: string;
  case_id: string;
  status: "running" | "completed" | "failed";
  started_at: string;
  finished_at: string | null;
  docs_total: number;
  cards: number;
  items_found: number;
  caught_by_auditor: number;
  quotes_rejected: number;
  repaired: number;
  already_done: number;
  needs_review: number;
  rules_loaded: number;
  rules_applied: number;
  log: RunLogEntry[];
}

export interface Rule {
  rule_id: string;
  rule: string;
  applies_when: string;
  learned_from: string; // card_id
  doctor_feedback: string;
  active: boolean;
  created_at: string;
}

export interface CaseInfo {
  case_id: string;
  label: string; // "Week of Nov 30"
  description: string;
}

export type LabelColor = "gray" | "blue" | "green" | "amber" | "red" | "purple" | "teal" | "pink";

// A doctor's own tag for organizing cards, like a Gmail label ("Discuss with team").
export interface Label {
  label_id: string;
  name: string;
  color: LabelColor;
}
