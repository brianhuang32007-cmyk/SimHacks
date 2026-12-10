import type { ApprovalCard, CheckResult, Rule, Run } from "@/lib/types";

export type NodeKind = "store" | "workflow" | "human";

export type NodeId =
  | "report"
  | "upload"
  | "gm"
  | "cards"
  | "you"
  | "learning"
  | "memory"
  | "onApproval"
  | "action"
  | "appointments"
  | "monitor"
  | "scorer"
  | "legal";

export interface TeamNode {
  id: NodeId;
  title: string;
  kind: NodeKind;
  /** Short line under the title: a table name, a tag, or where it lives. */
  sub: string;
  tag?: string;
  /** Table it writes, shown as a small chip inside the box. */
  chip?: string;
  about: string;
  startsWhen: string;
  reads: string;
  writes: string;
  /** Sim workflow or table name, shown in mono. */
  sim: string;
  simLabel: "Sim workflow" | "Sim table" | "Where";
  model?: string;
}

export const NODES: Record<NodeId, TeamNode> = {
  report: {
    id: "report",
    title: "New report",
    kind: "store",
    sub: "fp_documents",
    about:
      "Each test report arrives as one row: imaging, labs, pathology, discharge notes, specialist letters and ED notes. The full text is kept, every section of it.",
    startsWhen: "A report is uploaded for a patient.",
    reads: "Nothing",
    writes: "One row per report",
    sim: "fp_documents",
    simLabel: "Sim table",
  },
  upload: {
    id: "upload",
    title: "On Upload",
    kind: "workflow",
    sub: "Starts the work",
    tag: "code only",
    about:
      "Watches for new reports. A new row in fp_documents runs the General Manager for that one report. It makes no decisions of its own.",
    startsWhen: "A new row appears in fp_documents.",
    reads: "fp_documents",
    writes: "Nothing; it starts the General Manager for that report",
    sim: "Frontpage On Upload",
    simLabel: "Sim workflow",
  },
  gm: {
    id: "gm",
    title: "General Manager",
    kind: "workflow",
    sub: "Reads every report",
    tag: "4 Claude agents",
    about:
      "Loads the lessons learned from your edits and that patient's history, then reads a whole case or one uploaded report. Each report gets its own branch, run side by side. In each branch two Claude reads look for follow-ups on their own, code proves every quote, due date and existing order, and Claude writes the card. A report that fails is set aside so the rest of the run still finishes.",
    startsWhen:
      "On Upload starts it for one new report, or it is started for a whole case with a date (case_id, as_of, and optionally one report's doc_id).",
    reads: "Reports, that patient's history, orders and lessons (fp_rules)",
    writes: "fp_cards, fp_runs, and a note per card in fp_patient_history",
    sim: "Frontpage General Manager",
    simLabel: "Sim workflow",
    model: "Claude Sonnet 5.5",
  },
  cards: {
    id: "cards",
    title: "Cards and runs",
    kind: "store",
    sub: "fp_cards, fp_runs",
    chip: "+ fp_patient_history",
    about:
      "One card per report with follow-ups: what to do, by when, the quote it came from, a draft order and a calm message for the patient. Each run also leaves a short report of what it read and checked, and each card adds a note to that patient's history.",
    startsWhen: "The General Manager finishes a case.",
    reads: "Nothing",
    writes: "Cards waiting for you, one run report per run, and a history note per card",
    sim: "fp_cards, fp_runs, fp_patient_history",
    simLabel: "Sim table",
  },
  you: {
    id: "you",
    title: "You",
    kind: "human",
    sub: "This dashboard",
    about:
      "You approve a card with one click, edit it, label it, or mark it not needed. Nothing is sent to a patient and nothing is ordered before you approve.",
    startsWhen: "A card is waiting in your inbox.",
    reads: "fp_cards, fp_runs, live",
    writes: "Your decision on each card, and your edits",
    sim: "Frontpage dashboard",
    simLabel: "Where",
  },
  learning: {
    id: "learning",
    title: "Learning Manager",
    kind: "workflow",
    sub: "Learns from your edits",
    tag: "1 Claude agent",
    about:
      "Turns a correction you made into a short lesson, then checks the lesson in code before it is kept. Clinical changes are not learned.",
    startsWhen:
      "You correct a card and say why. It is started with the card and your words: card_id plus doctor_words, or the dashboard's doctor_feedback.",
    reads: "The card, your words, and fp_rules",
    writes: "fp_rules",
    sim: "Frontpage Learning Manager",
    simLabel: "Sim workflow",
  },
  memory: {
    id: "memory",
    title: "Memory",
    kind: "store",
    sub: "fp_rules",
    about:
      "The lessons learned from your edits. The General Manager loads them at the start of the next run, and every card names the lessons it used.",
    startsWhen: "The Learning Manager keeps a new lesson.",
    reads: "Nothing",
    writes: "One row per lesson",
    sim: "fp_rules",
    simLabel: "Sim table",
  },
  onApproval: {
    id: "onApproval",
    title: "On Approval",
    kind: "workflow",
    sub: "Starts the booking",
    tag: "code only",
    about:
      "Watches your decisions. When you approve a card, as is or with edits, it picks the first open imaging or lab follow-up on it and starts the Action Manager for that one.",
    startsWhen: "A card's status in fp_cards changes to approved or edited.",
    reads: "fp_cards",
    writes: "Nothing; it starts the Action Manager",
    sim: "Frontpage On Approval",
    simLabel: "Sim workflow",
  },
  action: {
    id: "action",
    title: "Action Manager",
    kind: "workflow",
    sub: "Books the follow-up",
    tag: "no AI",
    about:
      "Plain code, no AI. After you approve a card, it books one follow-up appointment in a practice calendar, not a real clinic's yet. It refuses a card you have not approved, moves on if a slot is already taken, reads the booking back to confirm it, and never books the same visit twice.",
    startsWhen:
      "On Approval starts it after you approve a card, with the card, who approved it, the department and the earliest date.",
    reads: "fp_cards, fp_slots, fp_appointments",
    writes: "fp_appointments",
    sim: "Frontpage Action Manager",
    simLabel: "Sim workflow",
  },
  appointments: {
    id: "appointments",
    title: "Appointments",
    kind: "store",
    sub: "fp_appointments",
    about:
      "One row per follow-up visit the Action Manager booked in the practice calendar. This dashboard does not show it yet.",
    startsWhen: "The Action Manager books a visit.",
    reads: "Nothing",
    writes: "One row per booking",
    sim: "fp_appointments",
    simLabel: "Sim table",
  },
  monitor: {
    id: "monitor",
    title: "Tracking Monitor",
    kind: "workflow",
    sub: "Every 5 minutes",
    tag: "no AI",
    chip: "fp_monitor",
    about:
      "Plain code on a timer, no AI. It finds cards due soon, overdue, waiting too long or needing review, and reports that were never processed, and writes one row per check. This dashboard does not show those rows yet.",
    startsWhen: "Every 5 minutes, daily at 07:00 UTC, or on request with a date.",
    reads: "fp_cards, fp_documents",
    writes: "fp_monitor",
    sim: "Frontpage Tracking Monitor",
    simLabel: "Sim workflow",
  },
  scorer: {
    id: "scorer",
    title: "Improvement Scorer",
    kind: "workflow",
    sub: "Daily at 07:30 UTC",
    tag: "no AI",
    chip: "fp_scores",
    about:
      "Plain code, no AI. It scores every run: how many cards needed review, how many checks failed, how many lessons were applied and how doctors decided. Then it says whether the latest run is better, worse or unchanged.",
    startsWhen: "Daily at 07:30 UTC, or on request.",
    reads: "fp_runs, fp_cards",
    writes: "fp_scores",
    sim: "Frontpage Improvement Scorer",
    simLabel: "Sim workflow",
  },
  legal: {
    id: "legal",
    title: "Legal Researcher",
    kind: "workflow",
    sub: "On request",
    tag: "1 Claude agent",
    about:
      "For a planned step, such as emailing a patient, it searches the legal and policy library. Claude quotes the passages that apply with their source, and code checks every quote word for word against what was found. It writes a question for a compliance lead and gives no ruling.",
    startsWhen: "It is started with the planned step (planned_step), and optionally the card (card_id).",
    reads: "The legal and policy library",
    writes: "Quoted passages and a question for a compliance lead",
    sim: "Frontpage Legal Researcher",
    simLabel: "Sim workflow",
  },
};

/** Order used by arrow keys and by the phone list. */
export const NODE_ORDER: NodeId[] = [
  "report",
  "upload",
  "gm",
  "cards",
  "you",
  "learning",
  "memory",
  "onApproval",
  "action",
  "appointments",
  "monitor",
  "scorer",
  "legal",
];

export const CHECK_WORDS: Record<CheckResult["name"], string> = {
  quote_in_document: "Quote matches the report",
  due_date_math: "Due date worked out",
  existing_order_lookup: "Existing orders checked",
  summary_length: "Summary is short",
  email_safe_wording: "Patient message is calm",
  rule_ids_exist: "Lessons used are real",
  timing_change_has_rule: "Timing changes explained",
};

export function latestRun(runs: Run[]): Run | null {
  return [...runs].sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null;
}

export function activeRules(rules: Rule[]): Rule[] {
  return rules.filter((r) => r.active);
}

export function waitingCount(cards: ApprovalCard[]): number {
  return cards.filter((c) => c.status === "waiting").length;
}

const DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** "2026-12-08" -> "Dec 8, 2026" */
export function formatDate(iso: string): string {
  return DATE.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

/** Due window as "Dec 8 to Dec 22, 2026" or "by Dec 22, 2026". */
export function formatWindow(from: string | null, to: string | null): string | null {
  if (from && to) {
    const sameYear = from.slice(0, 4) === to.slice(0, 4);
    const start = sameYear ? DAY.format(new Date(`${from}T00:00:00Z`)) : formatDate(from);
    return `${start} to ${formatDate(to)}`;
  }
  if (to) return `by ${formatDate(to)}`;
  if (from) return `from ${formatDate(from)}`;
  return null;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
