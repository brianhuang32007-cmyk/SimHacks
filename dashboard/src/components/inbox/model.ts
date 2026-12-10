// Views, filters, URL helpers and formatting shared by the inbox, the sidebar and the command menu.
import { getCases, getRuns } from "@/lib/data";
import type { ApprovalCard, CardStatus, DocType, Rule, Run, Urgency } from "@/lib/types";

export type ViewKey = "needs" | "urgent" | "buried" | "review" | "ordered" | "done";

export interface ViewDef {
  key: ViewKey;
  label: string;
  match: (card: ApprovalCard) => boolean;
  hidden?: boolean; // reachable by URL (the Overview links to it) but not listed in the sidebar
}

const DONE: CardStatus[] = ["approved", "edited", "rejected"];

export const needsDoctor = (c: ApprovalCard) => c.status === "waiting" || c.status === "needs_review";
export const isBuried = (c: ApprovalCard) => c.items.some((i) => !i.in_impression);
export const caughtByAuditor = (c: ApprovalCard) => c.items.some((i) => i.found_by === "auditor");

export const VIEWS: ViewDef[] = [
  // Everything the doctor must act on, including cards the agent flagged for a careful read.
  { key: "needs", label: "To review", match: needsDoctor },
  { key: "urgent", label: "Urgent", match: (c) => c.urgency === "urgent" && needsDoctor(c) },
  { key: "review", label: "Read carefully", match: (c) => c.status === "needs_review" },
  { key: "ordered", label: "Already scheduled", match: (c) => c.status === "already_done" },
  { key: "done", label: "Done", match: (c) => DONE.includes(c.status) },
  { key: "buried", label: "Not in summary", match: isBuried, hidden: true },
];

export function getView(key: string | null): ViewDef {
  return VIEWS.find((v) => v.key === key) ?? VIEWS[0];
}

export function latestRun(caseId?: string): Run | null {
  const runs = getRuns().filter((r) => !caseId || r.case_id === caseId);
  return [...runs].sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null;
}

export function defaultCaseId(): string {
  return latestRun()?.case_id ?? getCases()[0]?.case_id ?? "";
}

export function resolveCaseId(param: string | null): string {
  return getCases().some((c) => c.case_id === param) ? (param as string) : defaultCaseId();
}

export function inboxHref(opts: { view?: ViewKey; caseId?: string; card?: string; label?: string }): string {
  const q = new URLSearchParams();
  if (opts.label) q.set("label", opts.label);
  else if (opts.view && opts.view !== "needs") q.set("view", opts.view);
  if (opts.caseId && opts.caseId !== defaultCaseId()) q.set("case", opts.caseId);
  if (opts.card) q.set("card", opts.card);
  const s = q.toString();
  return s ? `/inbox?${s}` : "/inbox";
}

export const URGENCY_ORDER: Urgency[] = ["urgent", "soon", "routine"];
export const URGENCY_LABEL: Record<Urgency, string> = { urgent: "Urgent", soon: "Soon", routine: "Routine" };

export const STATUS_LABEL: Record<CardStatus, string> = {
  waiting: "To review",
  approved: "Approved",
  edited: "Approved with edits",
  rejected: "Not needed",
  already_done: "Already scheduled",
  needs_review: "Read carefully",
};

export const DOC_TYPE_LABEL: Record<DocType, string> = {
  imaging: "Imaging report",
  lab: "Lab result",
  pathology: "Pathology report",
  discharge: "Discharge summary",
  specialist_letter: "Specialist letter",
  ed_note: "ED note",
};

/** Earliest due date across the card's items, for sorting; cards without dates sort last. */
export function firstDue(c: ApprovalCard): string {
  const dates = c.items.map((i) => i.due_from).filter((d): d is string => !!d);
  return dates.sort()[0] ?? "9999-12-31";
}

/** Cards in display order: urgency group, then earliest due date, then newest. */
export function sortCards(cards: ApprovalCard[]): ApprovalCard[] {
  return [...cards].sort(
    (a, b) =>
      URGENCY_ORDER.indexOf(a.urgency) - URGENCY_ORDER.indexOf(b.urgency) ||
      firstDue(a).localeCompare(firstDue(b)) ||
      b.created_at.localeCompare(a.created_at),
  );
}

export function matchesQuery(c: ApprovalCard, q: string): boolean {
  if (!q) return true;
  const hay = [c.patient_label, c.card_id, c.summary, ...c.items.map((i) => i.action)].join(" ").toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-03-02" -> "Mar 2, 2027"; parsed by hand so it never shifts with the viewer's time zone. */
export function formatDay(iso: string, withYear = true): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return withYear ? `${MONTHS[m - 1]} ${d}, ${y}` : `${MONTHS[m - 1]} ${d}`;
}

export function formatDueWindow(from: string | null, to: string | null): string {
  if (!from && !to) return "No date";
  if (from && to) {
    const sameYear = from.slice(0, 4) === to.slice(0, 4);
    return `${formatDay(from, !sameYear)} – ${formatDay(to)}`;
  }
  return from ? `From ${formatDay(from)}` : `By ${formatDay(to as string)}`;
}

/** Compact due window for list rows: "Mar 2–Jun 2 '27". */
export function shortDueWindow(c: ApprovalCard): string {
  const item = c.items.find((i) => i.due_from || i.due_to);
  if (!item) return "—";
  const from = item.due_from ?? item.due_to;
  const to = item.due_to ?? item.due_from;
  const yy = (to as string).slice(2, 4);
  if (from === to) return `${formatDay(from as string, false)} '${yy}`;
  return `${formatDay(from as string, false)}–${formatDay(to as string, false)} '${yy}`;
}

export function relativeTime(iso: string, now: number | null): string {
  if (now === null) return formatDay(iso, false);
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  return formatDay(iso, false);
}

/** "2 hours ago", "just now", or a date once it is a month old. */
export function timeAgo(iso: string, now: number | null): string {
  if (now === null) return formatDay(iso, false);
  const min = Math.floor(Math.max(0, now - new Date(iso).getTime()) / 60000);
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (min < 1) return "just now";
  if (min < 60) return plural(min, "minute");
  const h = Math.floor(min / 60);
  if (h < 24) return plural(h, "hour");
  const d = Math.floor(h / 24);
  if (d < 30) return plural(d, "day");
  return formatDay(iso);
}

/** Compact form for list rows: "11h ago", "3d ago", "just now", or "Nov 2" once it is a month old. */
export function shortAgo(iso: string, now: number | null): string {
  const rel = relativeTime(iso, now);
  if (rel === "now") return "just now";
  return /^\d+[mhd]$/.test(rel) ? `${rel} ago` : rel;
}

/** Rewrites ISO dates inside agent-drafted text ("2026-12-22") as "Dec 22, 2026". */
export function plainDates(text: string): string {
  return text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (m) => formatDay(m));
}

/** "by Dec 22, 2026", "from Mar 2, 2027", or "" when the item has no date. */
export function dueText(from: string | null, to: string | null): string {
  if (to) return `by ${formatDay(to)}`;
  if (from) return `from ${formatDay(from)}`;
  return "";
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function nextRuleId(rules: Rule[]): string {
  const max = rules.reduce((m, r) => {
    const n = Number(/^R-(\d+)$/.exec(r.rule_id)?.[1] ?? 0);
    return n > m ? n : m;
  }, 0);
  return `R-${String(max + 1).padStart(3, "0")}`;
}

export function ruleFromCard(card: ApprovalCard, rules: Rule[], note: string): Rule {
  return {
    rule_id: nextRuleId(rules),
    rule: note,
    applies_when: card.items[0]?.action ?? "Any card",
    learned_from: card.card_id,
    doctor_feedback: note,
    active: true,
    created_at: new Date().toISOString(),
  };
}

/** Typing targets where single-letter shortcuts must not fire. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** True while any modal (command menu, reject dialog) is open, so list shortcuts stay quiet. */
export function modalOpen(): boolean {
  return !!document.querySelector('[role="dialog"]:not([data-closed]), [role="menu"]:not([data-closed])');
}
