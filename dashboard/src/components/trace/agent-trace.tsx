"use client";

// Owned by the document builder. Keep this props interface: the inbox detail pane uses it.
// What the agent did for one document, step by step: read, find, audit, verify, repair, prepare.
import { useId, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Check,
  ChevronRight,
  CircleAlert,
  FileText,
  Inbox,
  Minus,
  PenLine,
  RotateCcw,
  ScanEye,
  Search,
  ShieldCheck,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getDocument } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ActionItem, ApprovalCard, CheckResult, Rule, Run, RunLogEntry } from "@/lib/types";
import { documentSections, sectionLabel } from "@/components/document/locate";
import { CheckList, checkLabel } from "./check-list";

export interface AgentTraceProps {
  card: ApprovalCard;
  run?: Run | null;
  className?: string;
}

type StepStatus = "done" | "fixed" | "failed" | "attention" | "skipped";

interface Step {
  key: string;
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
  status: StepStatus;
  at?: string;
  extra?: ReactNode;
  details?: ReactNode;
  defaultOpen?: boolean;
}

const STATUS_WORD: Record<StepStatus, string> = {
  done: "Done",
  fixed: "Failed, then fixed",
  failed: "Failed",
  attention: "Needs review",
  skipped: "Skipped",
};

// ISO -> "18:24:05" in UTC, so server and client render the same text.
function clock(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(11, 19);
}

function duration(from: string, to: string | null): string | null {
  if (!to) return null;
  const ms = new Date(to).getTime() - new Date(from).getTime();
  if (!Number.isFinite(ms) || ms < 0) return null;
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function joinLabels(checks: CheckResult[]) {
  return [...new Set(checks.map((c) => checkLabel(c.name).toLowerCase()))].join(", ");
}

function buildSteps(card: ApprovalCard, log: RunLogEntry[], rules: Rule[]): Step[] {
  const timeOf = (step: RunLogEntry["step"]) => log.find((e) => e.step === step)?.at;
  const logFor = (step: RunLogEntry["step"]) => log.filter((e) => e.step === step);
  const steps: Step[] = [];

  // Read
  const doc = getDocument(card.doc_id);
  const sections = doc ? documentSections(doc.text).filter((s) => s.name !== "HEADER") : [];
  steps.push({
    key: "read",
    icon: FileText,
    title: "Read",
    status: doc ? "done" : "skipped",
    at: timeOf("read"),
    detail: doc
      ? `Read the full document, ${plural(sections.length, "section")}`
      : "Document text is not loaded",
    details:
      sections.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {sections.map((s) => (
            <span key={s.index} className="rounded-[4px] border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {sectionLabel(s.name)}
              <span className="ml-1.5 font-mono tabular-nums opacity-70">{s.lines}</span>
            </span>
          ))}
        </div>
      ) : undefined,
  });

  // Find
  const finder = card.items.filter((i) => i.found_by !== "auditor");
  steps.push({
    key: "find",
    icon: Search,
    title: "Find",
    status: "done",
    at: timeOf("find"),
    detail:
      finder.length > 0
        ? `Finder found ${plural(finder.length, "follow-up")}`
        : "Finder found no follow-ups",
    details: finder.length > 0 ? <ItemList items={finder} /> : undefined,
  });

  // Audit
  const caught = card.items.filter((i) => i.found_by === "auditor");
  const confirmed = card.items.filter((i) => i.found_by === "both");
  steps.push({
    key: "audit",
    icon: ScanEye,
    title: "Audit",
    status: "done",
    at: timeOf("audit"),
    defaultOpen: caught.length > 0,
    detail:
      caught.length > 0 ? (
        <span className="text-foreground">
          Auditor caught {caught.length} the Finder missed
          {confirmed.length > 0 && <span className="text-muted-foreground">, confirmed {confirmed.length}</span>}
        </span>
      ) : confirmed.length > 0 ? (
        `Re-read independently, confirmed ${confirmed.length} of ${finder.length}; nothing missed`
      ) : (
        "Re-read independently; nothing missed"
      ),
    extra:
      caught.length > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-[4px] bg-buried/15 px-1.5 py-0.5 text-[11px] text-buried">
          <ScanEye className="size-3" aria-hidden />
          Caught {caught.map((i) => i.id).join(", ")}
        </span>
      ) : undefined,
    details: caught.length > 0 ? <ItemList items={caught} /> : undefined,
  });

  // Verify, then Repair and Re-check
  const first = card.checks.filter((c) => c.attempt === 1);
  const second = card.checks.filter((c) => c.attempt === 2);
  const failedFirst = first.filter((c) => !c.pass);
  const failedSecond = second.filter((c) => !c.pass);
  const repaired = second.length > 0 && failedSecond.length === 0;
  steps.push({
    key: "verify",
    icon: ShieldCheck,
    title: "Verify",
    at: timeOf("verify"),
    status:
      first.length === 0 ? "skipped" : failedFirst.length === 0 ? "done" : repaired ? "fixed" : "failed",
    detail:
      first.length === 0
        ? "No checks recorded"
        : failedFirst.length === 0
          ? `${plural(first.length, "check")} run in code, all passed`
          : `${failedFirst.length} of ${first.length} failed: ${joinLabels(failedFirst)}`,
    details: first.length > 0 ? <CheckList checks={first} /> : undefined,
  });

  if (second.length > 0) {
    const repairLog = logFor("repair");
    steps.push({
      key: "repair",
      icon: Wrench,
      title: "Repair and re-check",
      at: timeOf("repair"),
      status: repaired ? "done" : "failed",
      defaultOpen: true,
      detail: repaired
        ? `Fixed ${failedFirst.length > 0 ? joinLabels(failedFirst) : "its output"}; re-check passed ${second.length}/${second.length}`
        : `Re-check still failing: ${joinLabels(failedSecond)}`,
      details: (
        <div className="space-y-3">
          <CheckList checks={[...failedFirst, ...second]} />
          {repairLog.length > 0 && <LogLines entries={repairLog} />}
        </div>
      ),
    });
  }

  // Prepare
  const words = card.summary.trim() ? card.summary.trim().split(/\s+/).length : 0;
  const ruleById = new Map(rules.map((r) => [r.rule_id, r]));
  steps.push({
    key: "prepare",
    icon: PenLine,
    title: "Prepare",
    at: timeOf("prepare"),
    status: words > 0 ? "done" : "skipped",
    detail:
      words > 0
        ? `Wrote a ${words}-word summary, order draft, patient email and booking request`
        : "Nothing to prepare",
    extra:
      card.rules_applied.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1">
          <span className="mr-0.5 text-[11px] text-muted-foreground">Rules applied</span>
          {card.rules_applied.map((ra) => {
            const rule = ruleById.get(ra.rule_id);
            return (
              <Tooltip key={ra.rule_id}>
                <TooltipTrigger
                  className="rounded-[4px] border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-primary outline-none transition-[background-color] duration-150 ease-out hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {ra.rule_id}
                </TooltipTrigger>
                <TooltipContent side="top" className="flex-col items-start gap-1 text-left">
                  <span>{rule ? rule.rule : "Rule text not loaded"}</span>
                  <span className="opacity-60">{ra.effect}</span>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      ) : undefined,
    details:
      words > 0 ? (
        <div className="space-y-2">
          <p className="rounded-md border border-border bg-muted/40 px-2.5 py-2 text-xs leading-5 text-foreground">
            {card.summary}
          </p>
          {card.rules_applied.map((ra) => (
            <p key={ra.rule_id} className="text-xs text-muted-foreground">
              <span className="font-mono text-[11px] text-primary">{ra.rule_id}</span> {ra.effect}
            </p>
          ))}
        </div>
      ) : undefined,
  });

  // Outcome
  const finishAt = timeOf("finish") ?? card.created_at;
  const note = card.doctor_note ? <LogQuote text={card.doctor_note} /> : undefined;
  const outcome: Record<ApprovalCard["status"], Pick<Step, "title" | "detail" | "status">> = {
    waiting: {
      title: "Ready for doctor",
      status: "done",
      detail: "Approval card is waiting for one click",
    },
    needs_review: {
      title: "Needs review",
      status: "attention",
      detail: "A check failed twice or confidence is low; the doctor reads this one in full",
    },
    already_done: {
      title: "Already ordered",
      status: "done",
      detail: (() => {
        const id = card.items.find((i) => i.existing_order_id)?.existing_order_id;
        return id ? `Matching order ${id} exists; nothing to order twice` : "A matching order exists; nothing to order twice";
      })(),
    },
    approved: { title: "Approved by doctor", status: "done", detail: "Order, email and booking sent as prepared" },
    edited: { title: "Approved with edits", status: "done", detail: "The doctor's edit becomes a rule for the next run" },
    rejected: { title: "Rejected by doctor", status: "skipped", detail: "Nothing sent; the doctor's reason becomes a rule" },
  };
  steps.push({
    key: "outcome",
    icon: Inbox,
    at: finishAt,
    ...outcome[card.status],
    details: note,
  });

  return steps;
}

export function AgentTrace({ card, run, className }: AgentTraceProps) {
  const { rules } = useStore();
  const log = useMemo(() => (run?.log ?? []).filter((e) => e.doc_id === card.doc_id), [run, card.doc_id]);
  const steps = useMemo(() => buildSteps(card, log, rules), [card, log, rules]);
  const took = run ? duration(run.started_at, run.finished_at) : null;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span>Agent trace</span>
        {run ? (
          <span className="flex items-center gap-2">
            <span className="font-mono">{run.run_id}</span>
            <RunStatus status={run.status} />
            {took && <span className="font-mono tabular-nums">{took}</span>}
          </span>
        ) : (
          <span>Run record not loaded; steps come from the card</span>
        )}
      </div>

      <ol className="relative">
        {steps.map((step, i) => (
          <TraceStep key={step.key} step={step} last={i === steps.length - 1} />
        ))}
      </ol>
    </div>
  );
}

function RunStatus({ status }: { status: Run["status"] }) {
  if (status === "running") {
    return (
      <span className="flex items-center gap-1.5 text-primary">
        <span className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" aria-hidden />
        Running
      </span>
    );
  }
  if (status === "failed") return <span className="text-urgent">Failed</span>;
  return <span>Completed</span>;
}

function StatusGlyph({ status }: { status: StepStatus }) {
  const base = "relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full";
  switch (status) {
    case "done":
      return (
        <span className={cn(base, "border border-border bg-card text-ok")}>
          <Check className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "fixed":
      return (
        <span className={cn(base, "border border-soon/40 bg-card text-soon")}>
          <RotateCcw className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "failed":
      return (
        <span className={cn(base, "border border-urgent/40 bg-card text-urgent")}>
          <X className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "attention":
      return (
        <span className={cn(base, "border border-soon/40 bg-card text-soon")}>
          <CircleAlert className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "skipped":
      return (
        <span className={cn(base, "border border-dashed border-muted-foreground/40 bg-card text-muted-foreground")}>
          <Minus className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
  }
}

function TraceStep({ step, last }: { step: Step; last: boolean }) {
  const [open, setOpen] = useState(step.defaultOpen ?? false);
  const reduce = useReducedMotion();
  const id = useId();
  const Icon = step.icon;
  const expandable = !!step.details;
  const muted = step.status === "skipped";

  return (
    <li className="relative flex gap-3 pb-1">
      {!last && <span aria-hidden className="absolute top-6 bottom-0 left-[9.5px] w-px bg-border" />}
      <div className="pt-1.5">
        <StatusGlyph status={step.status} />
        <span className="sr-only">{STATUS_WORD[step.status]}</span>
      </div>

      <div className="min-w-0 flex-1 pb-2">
        <button
          type="button"
          disabled={!expandable}
          aria-expanded={expandable ? open : undefined}
          aria-controls={expandable ? id : undefined}
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "group flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left outline-none",
            "transition-[background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring",
            expandable ? "hover:bg-accent/60 active:bg-accent" : "cursor-default",
          )}
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Icon className={cn("size-3.5 shrink-0 text-muted-foreground", muted && "opacity-60")} aria-hidden />
              <span className={cn("text-[13px] font-medium", muted ? "text-muted-foreground" : "text-foreground")}>
                {step.title}
              </span>
              {(step.status === "fixed" || step.status === "failed" || step.status === "attention") && (
                <span
                  className={cn(
                    "rounded-[4px] px-1.5 py-px text-[10.5px]",
                    step.status === "failed" ? "bg-urgent/15 text-urgent" : "bg-soon/15 text-soon",
                  )}
                >
                  {STATUS_WORD[step.status]}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{step.detail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
            {step.at && (
              <time dateTime={step.at} className="font-mono text-[11px] text-muted-foreground tabular-nums">
                {clock(step.at)}
              </time>
            )}
            {expandable && (
              <ChevronRight
                aria-hidden
                className={cn(
                  "size-3.5 text-muted-foreground/70 transition-transform duration-150 ease-out group-hover:text-muted-foreground",
                  open && "rotate-90",
                )}
              />
            )}
          </div>
        </button>

        {step.extra && <div className="px-2 pt-1">{step.extra}</div>}

        <AnimatePresence initial={false}>
          {expandable && open && (
            <motion.div
              id={id}
              key="details"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="overflow-hidden"
            >
              <div className="px-2 pt-2 pb-1">{step.details}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </li>
  );
}

function ItemList({ items }: { items: ActionItem[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-2 px-2.5 py-1.5 text-xs">
          <span className="font-mono text-[11px] text-muted-foreground">{item.id}</span>
          <span className="min-w-0 flex-1 truncate text-foreground" title={item.quote}>
            {item.action}
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">{sectionLabel(item.section)}</span>
          {!item.in_impression && (
            <span className="shrink-0 rounded-[4px] bg-buried/15 px-1.5 py-px text-[10.5px] text-buried">Buried</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function LogLines({ entries }: { entries: RunLogEntry[] }) {
  return (
    <ul className="space-y-1">
      {entries.map((e, i) => (
        <li key={`${e.at}-${i}`} className="flex gap-2 text-xs">
          <time dateTime={e.at} className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
            {clock(e.at)}
          </time>
          <span className="text-muted-foreground">{e.detail}</span>
        </li>
      ))}
    </ul>
  );
}

function LogQuote({ text }: { text: string }) {
  return (
    <p className="border-l-2 border-border pl-2.5 text-xs leading-5 text-muted-foreground">
      Doctor&rsquo;s note: <span className="text-foreground">{text}</span>
    </p>
  );
}
