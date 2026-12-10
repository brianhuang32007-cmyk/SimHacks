// Numbers for the overview, derived from the latest run (agent work) and the store (doctor decisions).
import { getCases, getRuns } from "@/lib/data";
import type { ApprovalCard, Rule, Run, RunLogEntry } from "@/lib/types";
import { needsDoctor, sortCards } from "@/components/inbox/model";

export interface OverviewStats {
  run: Run | null;
  caseLabel: string;
  docsRead: number;
  itemsFound: number;
  buried: number;
  buriedShare: number; // 0..1
  caughtByAuditor: number;
  checksPassed: number;
  checksTotal: number;
  repaired: number;
  cardsPrepared: number;
  waiting: number;
  approved: number;
  openFollowUps: number;
  rulesLearned: number;
  rulesApplied: number;
  rulesLoaded: number;
}

export function getLatestRun(): Run | null {
  return [...getRuns()].sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null;
}

export function caseLabel(caseId: string): string {
  return getCases().find((c) => c.case_id === caseId)?.label ?? caseId;
}

const APPROVED: ApprovalCard["status"][] = ["approved", "edited"];

export function deriveStats(run: Run | null, cards: ApprovalCard[], rules: Rule[]): OverviewStats {
  const runCards = run ? cards.filter((c) => c.run_id === run.run_id) : [];
  const items = runCards.flatMap((c) => c.items);
  const itemsFound = items.length || (run?.items_found ?? 0);
  const buried = items.filter((i) => !i.in_impression).length;

  // A check counts once: its re-check (attempt 2) replaces the first attempt when there is one.
  let checksPassed = 0;
  let checksTotal = 0;
  for (const card of runCards) {
    const final = new Map<string, boolean>();
    for (const check of [...card.checks].sort((a, b) => a.attempt - b.attempt)) final.set(check.name, check.pass);
    checksTotal += final.size;
    for (const pass of final.values()) if (pass) checksPassed += 1;
  }

  const approvedCards = runCards.filter((c) => APPROVED.includes(c.status));
  return {
    run,
    caseLabel: run ? caseLabel(run.case_id) : "",
    docsRead: run?.docs_total ?? 0,
    itemsFound,
    buried,
    buriedShare: itemsFound ? buried / itemsFound : 0,
    caughtByAuditor: run?.caught_by_auditor ?? items.filter((i) => i.found_by === "auditor").length,
    checksPassed,
    checksTotal,
    repaired: run?.repaired ?? 0,
    cardsPrepared: runCards.length || (run?.cards ?? 0),
    waiting: runCards.filter(needsDoctor).length,
    approved: approvedCards.length,
    openFollowUps: approvedCards.flatMap((c) => c.items).filter((i) => !i.already_done).length,
    rulesLearned: rules.filter((r) => r.active).length,
    rulesApplied: run?.rules_applied ?? 0,
    rulesLoaded: run?.rules_loaded ?? 0,
  };
}

/** The cards that wait for the doctor, most urgent first, across every case. */
export function urgentQueue(cards: ApprovalCard[]): ApprovalCard[] {
  return sortCards(cards.filter(needsDoctor));
}

export interface FeedEntry extends RunLogEntry {
  key: string;
  run_id: string;
  case_id: string;
  card: ApprovalCard | null;
}

/** The newest log entries across all runs, each tied to its card when the entry names a document. */
export function activityFeed(cards: ApprovalCard[], limit = 12): FeedEntry[] {
  return getRuns()
    .flatMap((run) =>
      run.log.map((entry, i) => ({
        ...entry,
        key: `${run.run_id}-${i}`,
        run_id: run.run_id,
        case_id: run.case_id,
        card: entry.doc_id
          ? (cards.find((c) => c.doc_id === entry.doc_id && c.run_id === run.run_id) ??
            cards.find((c) => c.doc_id === entry.doc_id) ??
            null)
          : null,
      })),
    )
    .sort((a, b) => b.at.localeCompare(a.at) || b.key.localeCompare(a.key))
    .slice(0, limit);
}

export interface RuleUse {
  rule: Rule;
  cards: ApprovalCard[];
}

/** The newest rules with the cards they were applied to. */
export function recentRules(rules: Rule[], cards: ApprovalCard[], limit = 3): RuleUse[] {
  return [...rules]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit)
    .map((rule) => ({
      rule,
      cards: cards.filter((c) => c.rules_applied.some((r) => r.rule_id === rule.rule_id)),
    }));
}

const STEP_TO_AGENT: Partial<Record<RunLogEntry["step"], AgentKey>> = {
  plan: "reader",
  read: "reader",
  find: "finder",
  audit: "auditor",
  verify: "checker",
  repair: "checker",
  prepare: "preparer",
  learn: "learner",
};

export type AgentKey =
  | "reader"
  | "finder"
  | "auditor"
  | "checker"
  | "preparer"
  | "doctor"
  | "sender"
  | "tracker"
  | "learner";

/** While a run is in progress, the agent named by its newest log entry. */
export function activeAgent(run: Run | null): AgentKey | null {
  if (!run || run.status !== "running") return null;
  const last = [...run.log].sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  return last ? (STEP_TO_AGENT[last.step] ?? null) : "reader";
}
