"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Check, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDocument } from "@/lib/data";
import type { ApprovalCard, CheckResult, Run } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CHECK_WORDS, formatWindow, plural } from "./facts";

interface Step {
  name: string;
  hint: string;
  by: "claude" | "code";
}

const STEPS: Step[] = [
  { name: "Retrieve context", hint: "Picks lessons that fit", by: "code" },
  { name: "Finder", hint: "Reads every section", by: "claude" },
  { name: "Auditor", hint: "Second read, on its own", by: "claude" },
  { name: "Check document", hint: "Every quote, word for word", by: "code" },
  { name: "Needs repair?", hint: "Any check failed?", by: "code" },
  { name: "Repair", hint: "Fixes and checks again", by: "claude" },
  { name: "Merge checks", hint: "Due dates, existing orders", by: "code" },
  { name: "Writer", hint: "Card, order, patient message", by: "claude" },
  { name: "Build card", hint: "Ready for you", by: "code" },
];
const STEP_MS = 900;

function titleCase(section: string) {
  return section.charAt(0) + section.slice(1).toLowerCase();
}

/** Latest attempt of each check, in first-seen order. */
function finalChecks(checks: CheckResult[]): CheckResult[] {
  const byName = new Map<string, CheckResult>();
  for (const c of checks) {
    const prev = byName.get(c.name);
    if (!prev || c.attempt >= prev.attempt) byName.set(c.name, c);
  }
  return [...byName.values()];
}

export function ReportPipeline({ cards, runs }: { cards: ApprovalCard[]; runs: Run[] }) {
  const reduce = useReducedMotion();
  const card = useMemo(
    () =>
      cards.find((c) => c.card_id === "C-B-016") ??
      cards.find((c) => c.status === "waiting" && c.items.some((i) => !i.in_impression)) ??
      cards[0] ??
      null,
    [cards],
  );
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (step >= STEPS.length - 1) setPlaying(false);
      else setStep((s) => s + 1);
    }, STEP_MS);
    return () => clearTimeout(t);
  }, [playing, step]);

  if (!card) return null;
  const doc = getDocument(card.doc_id);
  const item = card.items.find((i) => !i.in_impression) ?? card.items[0];
  const run = runs.find((r) => r.run_id === card.run_id);
  const quoteFirst = card.checks.find((c) => c.name === "quote_in_document" && c.attempt === 1);
  const failedFirst = card.checks.filter((c) => c.attempt === 1 && !c.pass);
  const repaired = card.checks.some((c) => c.attempt === 2);
  const checks = finalChecks(card.checks);
  const dueWindow = item ? formatWindow(item.due_from, item.due_to) : null;
  const lessonsLoaded = run?.rules_loaded ?? 0;

  const quoteEl =
    item ? (
      <blockquote className="mt-2 border-l-2 border-primary/50 pl-3 text-[13px] leading-relaxed text-foreground">
        {item.quote}
      </blockquote>
    ) : null;

  const outputs: ReactNode[] = [
    <>
      Loaded {plural(lessonsLoaded, "lesson")} from memory.{" "}
      {card.rules_applied.length
        ? `${plural(card.rules_applied.length, "lesson")} fit this report.`
        : "None changed this report."}
    </>,
    item ? (
      <>
        Found: <span className="text-foreground">{item.action.toLowerCase()}</span>, in the{" "}
        {titleCase(item.section)} section
        {item.in_impression ? "." : ", not in the report's summary (Impression)."}
      </>
    ) : (
      "No follow-up in this report."
    ),
    item?.found_by === "both"
      ? "Both reads found it on their own, so it is very unlikely to be a miss."
      : item?.found_by === "auditor"
        ? "Only the second read found it. The first read missed it, and this step caught it."
        : "Only the first read found it; the second read did not, so it gets extra checks.",
    quoteFirst?.pass ? (
      <>
        Checked word for word against the report: it matches.
        {quoteEl}
      </>
    ) : (
      "The first quote did not match the report word for word, so it is not trusted yet."
    ),
    failedFirst.length
      ? `Yes: ${failedFirst.map((c) => CHECK_WORDS[c.name].toLowerCase()).join(", ")} failed.`
      : "No. Every check passed on the first try.",
    repaired ? (
      <>
        Fixed. The quote was taken again from the report and now matches word for word.
        {quoteEl}
      </>
    ) : (
      "Skipped. Nothing needed fixing."
    ),
    item ? (
      <>
        Due <span className="text-foreground">{dueWindow ??"with no date"}</span>.{" "}
        {item.already_done
          ? "Already scheduled, so no new order is drafted."
          : "Not already scheduled, so one new order is drafted. Nothing is ordered twice."}
      </>
    ) : (
      "Nothing to merge."
    ),
    <span key="w" className="text-foreground">
      {card.summary}
    </span>,
    <>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>
          Status: <span className="text-foreground">To review</span>
        </span>
        <Link
          href={`/inbox?case=${card.case_id}&card=${card.card_id}`}
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          Open in inbox <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </span>
      <span className="mt-2.5 flex flex-wrap gap-1.5">
        {checks.map((c) => (
          <span
            key={c.name}
            className={cn(
              "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11.5px]",
              c.pass ? "border-border text-muted-foreground" : "border-destructive/40 text-destructive",
            )}
          >
            {c.pass ? <Check className="size-3" aria-hidden /> : <X className="size-3" aria-hidden />}
            {CHECK_WORDS[c.name]}
          </span>
        ))}
      </span>
    </>,
  ];

  const play = () => {
    if (step >= STEPS.length - 1) setStep(0);
    setPlaying(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          A real report:{" "}
          <span className="text-foreground">{doc?.title ?? "Report"}</span> for {card.patient_label}.
        </p>
        <div className="flex items-center gap-1.5">
          {playing ? (
            <Button size="sm" variant="outline" onClick={() => setPlaying(false)}>
              <Pause aria-hidden /> Pause
            </Button>
          ) : (
            <Button size="sm" onClick={play}>
              <Play aria-hidden /> {step === 0 ? "Play" : step >= STEPS.length - 1 ? "Play again" : "Resume"}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setStep(0);
              setPlaying(true);
            }}
            aria-label="Replay from the start"
            title="Replay from the start"
          >
            <RotateCcw aria-hidden />
          </Button>
        </div>
      </div>

      <ol className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-5 xl:grid-cols-9">
        {STEPS.map((s, i) => {
          const state = i < step ? "done" : i === step ? "now" : "next";
          return (
            <li key={s.name} className="bg-background">
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setStep(i);
                }}
                aria-current={state === "now" ? "step" : undefined}
                className={cn(
                  "relative flex h-full w-full flex-col items-start gap-1.5 px-2.5 py-2.5 text-left transition-colors outline-none",
                  "hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  state === "now" && "bg-primary/10",
                )}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className="text-[10.5px] tabular-nums text-muted-foreground">{i + 1}</span>
                  <span
                    className={cn(
                      "rounded px-1 text-[9.5px] font-medium tracking-wider",
                      s.by === "claude" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {s.by === "claude" ? "CLAUDE" : "CODE"}
                  </span>
                </span>
                <span
                  className={cn(
                    "text-[12.5px] leading-snug font-medium",
                    state === "next" ? "text-muted-foreground" : "text-foreground",
                  )}
                >
                  {s.name}
                </span>
                <span className="text-[11px] leading-snug text-muted-foreground">{s.hint}</span>
                {state === "now" && (
                  <motion.span
                    layoutId="fp-step-bar"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                    transition={{ duration: reduce ? 0 : 0.25 }}
                    aria-hidden
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="min-h-[104px] rounded-lg border border-border bg-card px-4 py-3.5" aria-live="polite">
        <div className="mb-1.5 text-[11.5px] text-muted-foreground">
          Step {step + 1} of {STEPS.length} · {STEPS[step].name}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={reduce ? false : { opacity: 0.3, x: 6 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0.3 }}
            transition={{ duration: 0.15 }}
            className="text-[13px] leading-relaxed text-muted-foreground"
          >
            {outputs[step]}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
