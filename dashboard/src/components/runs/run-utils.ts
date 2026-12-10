// Formatting and derivation helpers shared by the Runs, Rulebook and Documents screens.
// Dates are formatted from the ISO string in UTC so server and client render the same text.
import type { ApprovalCard, CaseInfo, Rule, Run } from "@/lib/types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "Dec 9, 18:24" */
export function formatDateTime(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "—";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "Dec 2, 2026" from YYYY-MM-DD or ISO */
export function formatDate(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "—";
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "18:24:05" */
export function formatClock(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "—";
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
}

/** "23m 04s", "1h 02m", "48s" */
export function formatDuration(ms: number | null): string {
  if (ms == null || ms < 0) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${pad(s % 60)}s`;
  return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
}

/** "23 minutes", "1 hour 2 minutes", "48 seconds" */
export function plainDuration(ms: number | null): string {
  if (ms == null || ms < 0) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} seconds`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} ${m === 1 ? "minute" : "minutes"}`;
  const h = Math.floor(m / 60);
  return `${h} ${h === 1 ? "hour" : "hours"}${m % 60 ? ` ${m % 60} min` : ""}`;
}

export function runDuration(run: Run): number | null {
  const a = parse(run.started_at);
  const b = parse(run.finished_at);
  return a && b ? b.getTime() - a.getTime() : null;
}

/** "+07:00" offset of a log entry from the run start */
export function formatOffset(startIso: string, iso: string): string {
  const a = parse(startIso);
  const b = parse(iso);
  if (!a || !b) return "";
  const s = Math.max(0, Math.round((b.getTime() - a.getTime()) / 1000));
  return `+${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export function caseLabel(cases: CaseInfo[], caseId: string): string {
  return cases.find((c) => c.case_id === caseId)?.label ?? caseId;
}

/** Short case name: "case-A" -> "Case A" */
export function caseShort(caseId: string): string {
  const m = /^case-(.+)$/.exec(caseId);
  return m ? `Case ${m[1]}` : caseId;
}

export function inboxHref(opts: { caseId?: string; cardId?: string }): string {
  const q = new URLSearchParams();
  if (opts.caseId) q.set("case", opts.caseId);
  if (opts.cardId) q.set("card", opts.cardId);
  const s = q.toString();
  return s ? `/inbox?${s}` : "/inbox";
}

/** The case a card belongs to; falls back to the id pattern C-A-004 when the card is not loaded. */
export function caseOfCard(cards: ApprovalCard[], cardId: string): string | null {
  const card = cards.find((c) => c.card_id === cardId);
  if (card) return card.case_id;
  const m = /^C-([A-Z])-/.exec(cardId);
  return m ? `case-${m[1]}` : null;
}

/** Most recent run per case, newest first by start time. */
export function latestRunForCase(runs: Run[], caseId: string): Run | null {
  return (
    runs
      .filter((r) => r.case_id === caseId)
      .sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null
  );
}

export interface RuleUse {
  card: ApprovalCard;
  effect: string;
}

export function usesOfRule(cards: ApprovalCard[], ruleId: string): RuleUse[] {
  const out: RuleUse[] = [];
  for (const card of cards) {
    for (const ra of card.rules_applied) if (ra.rule_id === ruleId) out.push({ card, effect: ra.effect });
  }
  return out;
}

/** Drops the internal item id: "A1: follow-up moved ..." -> "Follow-up moved ..." */
export function plainEffect(effect: string): string {
  const s = effect.replace(/^A\d+:\s*/, "").replace(/^ORD-\d+\s+/, "the same test was ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Pulls "6-12 months" and "3-6 months" out of an effect like "moved from 6-12 months to 3-6 months". */
export function beforeAfter(effect: string): { before: string; after: string } | null {
  const m = /from\s+(.+?)\s+to\s+(.+?)(?:\s*\(|[.;,]|$)/i.exec(effect);
  return m ? { before: m[1].trim(), after: m[2].trim() } : null;
}

/** Rules that were in the Rulebook when a run started. */
export function rulesLoadedFor(run: Run, rules: Rule[]): Rule[] {
  return rules.filter((r) => r.created_at <= run.started_at);
}
