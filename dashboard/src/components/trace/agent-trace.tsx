"use client";

// Owned by the document builder. Keep this props interface: the inbox detail pane uses it.
// "How it was checked": what happened to one report, one plain sentence per step. Details stay one
// click away for the curious.
import { useId, useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronRight, CircleAlert, Minus, RotateCcw, X } from "lucide-react";
import { getDocument, getOrders } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ActionItem, ApprovalCard, Rule, Run } from "@/lib/types";
import { documentSections } from "@/components/document/locate";
import { lowerFirst, plainDate, plainSection, plural } from "@/components/document/plain";
import { CheckList } from "./check-list";

export interface AgentTraceProps {
  card: ApprovalCard;
  run?: Run | null;
  className?: string;
}

type StepStatus = "done" | "fixed" | "failed" | "attention" | "skipped";

interface Step {
  key: string;
  text: ReactNode;
  note?: string;
  status: StepStatus;
  details?: ReactNode;
}

const STATUS_WORD: Record<StepStatus, string> = {
  done: "Done",
  fixed: "Fixed on second try",
  failed: "Did not pass",
  attention: "Needs your review",
  skipped: "Skipped",
};

function sectionsOf(items: ActionItem[]) {
  return [...new Set(items.map((i) => plainSection(i.section)))].join(" and ");
}

function buildSteps(card: ApprovalCard, rules: Rule[]): Step[] {
  const steps: Step[] = [];

  // 1. Read
  const doc = getDocument(card.doc_id);
  const sections = doc ? documentSections(doc.text).filter((s) => s.name !== "HEADER") : [];
  steps.push({
    key: "read",
    status: doc ? "done" : "skipped",
    text: doc ? `Read the whole report (${plural(sections.length, "section")})` : "The report text is not loaded yet",
    details:
      sections.length > 0 ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {sections.map((s) => plainSection(s.name)).join(", ")}
        </p>
      ) : undefined,
  });

  // 2. First read
  const firstRead = card.items.filter((i) => i.found_by !== "auditor");
  steps.push({
    key: "find",
    status: "done",
    text:
      firstRead.length > 0
        ? `Found ${plural(firstRead.length, "follow-up")} in ${sectionsOf(firstRead)}`
        : "Found no follow-ups on the first read",
    details: firstRead.length > 0 ? <ItemList items={firstRead} /> : undefined,
  });

  // 3. Second, independent read
  const caught = card.items.filter((i) => i.found_by === "auditor");
  const confirmed = card.items.filter((i) => i.found_by === "both");
  steps.push({
    key: "second-read",
    status: "done",
    text:
      caught.length > 0
        ? `A second, independent read found ${caught.length} the first read missed`
        : confirmed.length > 0
          ? `A second, independent read found the same ${confirmed.length === 1 ? "follow-up" : "follow-ups"}`
          : "A second, independent read found nothing more",
    details: caught.length > 0 ? <ItemList items={caught} /> : undefined,
  });

  // 4. Wording and due date (plus the other checks, in the details)
  const first = card.checks.filter((c) => c.attempt === 1);
  const second = card.checks.filter((c) => c.attempt === 2);
  const failedFirst = first.filter((c) => !c.pass);
  const failedSecond = second.filter((c) => !c.pass);
  const status: StepStatus =
    first.length === 0
      ? "skipped"
      : failedFirst.length === 0
        ? "done"
        : second.length > 0 && failedSecond.length === 0
          ? "fixed"
          : "failed";
  const dueTo = card.items.find((i) => i.due_to)?.due_to;
  steps.push({
    key: "checks",
    status,
    text:
      first.length === 0
        ? "No checks were recorded"
        : `Checked the wording word for word${dueTo ? ` and the due date (by ${plainDate(dueTo)})` : ""}`,
    note: status === "fixed" ? "fixed on second try" : status === "failed" ? "a check still did not pass" : undefined,
    details: card.checks.length > 0 ? <CheckList checks={card.checks} /> : undefined,
  });

  // 5. Existing orders
  const done = card.items.filter((i) => i.already_done || i.existing_order_id);
  if (done.length > 0) {
    const orders = getOrders(card.patient_id);
    const match = orders.find((o) => o.order_id === done[0].existing_order_id);
    steps.push({
      key: "orders",
      status: "done",
      text: "Checked existing orders: already scheduled",
      details: match ? (
        <p className="text-xs leading-5 text-muted-foreground">
          {match.description}, ordered {plainDate(match.ordered_date)} ({match.status === "completed" ? "done" : "scheduled"})
        </p>
      ) : undefined,
    });
  } else if (card.checks.some((c) => c.name === "existing_order_lookup")) {
    steps.push({ key: "orders", status: "done", text: "Checked existing orders: none found" });
  }

  // 6. What the doctor taught it
  if (card.rules_applied.length > 0) {
    const ruleById = new Map(rules.map((r) => [r.rule_id, r]));
    const sentences = card.rules_applied.map((ra) => ruleById.get(ra.rule_id)?.rule ?? ra.effect);
    steps.push({
      key: "rules",
      status: "done",
      text: `Applied what you taught it: ${lowerFirst(sentences[0])}`,
      details: (
        <ul className="space-y-1 text-xs leading-5 text-muted-foreground">
          {card.rules_applied.map((ra, i) => (
            <li key={ra.rule_id}>
              {i > 0 && <span className="text-foreground">{sentences[i]} </span>}
              {ra.effect}
            </li>
          ))}
        </ul>
      ),
    });
  }

  // 7. Outcome
  const note = card.doctor_note ? (
    <p className="border-l-2 border-border pl-2.5 text-xs leading-5 text-muted-foreground">
      Your note: <span className="text-foreground">{card.doctor_note}</span>
    </p>
  ) : undefined;
  const outcome: Record<ApprovalCard["status"], Pick<Step, "text" | "status">> = {
    waiting: { text: "Ready for you", status: "done" },
    needs_review: { text: "Ready for you to read in full", status: "attention" },
    already_done: { text: "Nothing new to order", status: "done" },
    approved: { text: "You approved it", status: "done" },
    edited: { text: "You approved it with edits; it learned from your edits", status: "done" },
    rejected: { text: "You declined it; it learned from your reason", status: "skipped" },
  };
  steps.push({ key: "outcome", ...outcome[card.status], details: note });

  return steps;
}

export function AgentTrace({ card, run, className }: AgentTraceProps) {
  const { rules } = useStore();
  const steps = useMemo(() => buildSteps(card, rules), [card, rules]);

  return (
    <div className={cn("space-y-2", className)}>
      {run?.status === "running" && (
        <p className="flex items-center gap-1.5 text-[11px] text-primary">
          <span className="size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none" aria-hidden />
          Still checking
        </p>
      )}
      {run?.status === "failed" && <p className="text-[11px] text-urgent">Checking stopped early. Please read the report.</p>}
      <ol className="relative">
        {steps.map((step, i) => (
          <TraceStep key={step.key} step={step} last={i === steps.length - 1} />
        ))}
      </ol>
    </div>
  );
}

function StatusGlyph({ status }: { status: StepStatus }) {
  const base = "relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full bg-card";
  switch (status) {
    case "done":
      return (
        <span className={cn(base, "border border-border text-ok")}>
          <Check className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "fixed":
      return (
        <span className={cn(base, "border border-soon/40 text-soon")}>
          <RotateCcw className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "failed":
      return (
        <span className={cn(base, "border border-urgent/40 text-urgent")}>
          <X className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "attention":
      return (
        <span className={cn(base, "border border-soon/40 text-soon")}>
          <CircleAlert className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
    case "skipped":
      return (
        <span className={cn(base, "border border-dashed border-muted-foreground/40 text-muted-foreground")}>
          <Minus className="size-3" strokeWidth={2.5} aria-hidden />
        </span>
      );
  }
}

function TraceStep({ step, last }: { step: Step; last: boolean }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const id = useId();
  const expandable = !!step.details;

  return (
    <li className="relative flex gap-3">
      {!last && <span aria-hidden className="absolute top-7 bottom-0 left-[9.5px] w-px bg-border" />}
      <div className="pt-2">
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
            "group flex w-full items-start gap-2 rounded-md px-2 py-2 text-left outline-none",
            "transition-[background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring",
            expandable ? "hover:bg-accent/60 active:bg-accent" : "cursor-default",
          )}
        >
          <p
            className={cn(
              "min-w-0 flex-1 text-[13px] leading-5",
              step.status === "skipped" ? "text-muted-foreground" : "text-foreground",
            )}
          >
            {step.text}
            {step.note && (
              <span
                className={cn(
                  "ml-2 rounded-[4px] px-1.5 py-px text-[11px] whitespace-nowrap",
                  step.status === "failed" ? "bg-urgent/15 text-urgent" : "bg-soon/15 text-soon",
                )}
              >
                {step.note}
              </span>
            )}
          </p>
          {expandable && (
            <span className="flex shrink-0 items-center gap-1 pt-0.5 text-[11px] text-muted-foreground/80 group-hover:text-muted-foreground">
              Details
              <ChevronRight
                aria-hidden
                className={cn("size-3.5 transition-transform duration-150 ease-out", open && "rotate-90")}
              />
            </span>
          )}
        </button>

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
              <div className="px-2 pt-1 pb-2">{step.details}</div>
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
        <li key={item.id} className="flex items-center gap-2 px-2.5 py-2 text-xs">
          <span className="min-w-0 flex-1 truncate text-foreground" title={item.quote}>
            {item.action}
          </span>
          <span className="shrink-0 text-[11px] text-muted-foreground">{plainSection(item.section)}</span>
          {!item.in_impression && (
            <span className="shrink-0 rounded-[4px] bg-buried/15 px-1.5 py-px text-[11px] text-buried">Not in summary</span>
          )}
        </li>
      ))}
    </ul>
  );
}
