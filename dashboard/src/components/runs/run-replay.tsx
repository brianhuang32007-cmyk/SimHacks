"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, LoaderCircle, Play, RotateCcw, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { CaseInfo, Run } from "@/lib/types";
import { plainLog } from "./plain-log";
import { StepGlyph } from "./step-glyph";
import { formatDate, formatDuration, inboxHref, latestRunForCase } from "./run-utils";
import { useHotkeys } from "./use-hotkeys";

const caseLabelOf = (id: string) => getCases().find((c) => c.case_id === id)?.label ?? "This week";

const DURATION_MS = 20_000;
const LEAD_MS = 600;
const TICK_MS = 100;

type Phase = "running" | "done" | "stopped";

interface Replay {
  caseId: string;
  run: Run;
  offsets: number[]; // when each log entry appears, ms from start
  phase: Phase;
}

/**
 * Spreads the log over about 20 s: half by real timing, half evenly, so bursts stay readable
 * and long waits do not stall the replay.
 */
function schedule(run: Run): number[] {
  const n = run.log.length;
  if (n === 0) return [];
  if (n === 1) return [LEAD_MS];
  const times = run.log.map((e) => new Date(e.at).getTime());
  const first = times[0];
  const span = times[n - 1] - first;
  const usable = DURATION_MS - LEAD_MS - 400;
  return run.log.map((_, i) => {
    const even = i / (n - 1);
    const real = span > 0 && Number.isFinite(times[i]) ? Math.min(1, Math.max(0, (times[i] - first) / span)) : even;
    return Math.round(LEAD_MS + usable * (0.5 * even + 0.5 * real));
  });
}

export function RunReplay({ cases, runs }: { cases: CaseInfo[]; runs: Run[] }) {
  const [replay, setReplay] = useState<Replay | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const reduce = useReducedMotion();

  const latest = useMemo(
    () => cases.map((c) => ({ info: c, run: latestRunForCase(runs, c.case_id) })),
    [cases, runs],
  );

  const clear = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);

  const start = useCallback(
    (caseId: string) => {
      const run = latestRunForCase(runs, caseId);
      if (!run) return;
      clear();
      startedAt.current = performance.now();
      setElapsed(0);
      setReplay({ caseId, run, offsets: schedule(run), phase: "running" });
      timer.current = setInterval(() => {
        const t = performance.now() - startedAt.current;
        if (t >= DURATION_MS) {
          clear();
          setElapsed(DURATION_MS);
          setReplay((r) => (r ? { ...r, phase: "done" } : r));
        } else {
          setElapsed(t);
        }
      }, TICK_MS);
    },
    [runs],
  );

  const stop = useCallback(() => {
    clear();
    setReplay((r) => (r && r.phase === "running" ? { ...r, phase: "stopped" } : r));
  }, []);

  const hotkeys: Record<string, () => void> = replay?.phase === "running" ? { Escape: stop } : {};
  latest.forEach((l, i) => {
    if (l.run && i < 9) hotkeys[String(i + 1)] = () => start(l.info.case_id);
  });
  useHotkeys(hotkeys);

  return (
    <section aria-labelledby="cases-heading" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="cases-heading" className="text-[13px] font-medium">
          Watch it work
        </h2>
        <span className="text-[11px] text-muted-foreground">A replay of a past week, sped up</span>
      </div>

      <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
        {latest.map(({ info, run }, i) => {
          const active = replay?.caseId === info.case_id && replay.phase === "running";
          return (
            <div
              key={info.case_id}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 transition-colors duration-150",
                active && "border-primary/50",
              )}
            >
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{info.label}</span>
                <p className="truncate text-[12px] text-muted-foreground">
                  {run ? `${run.docs_total} reports, read ${formatDate(run.started_at)}` : "Not read yet"}
                </p>
              </div>
              <Button
                size="sm"
                variant={active ? "secondary" : "outline"}
                disabled={!run || active}
                onClick={() => start(info.case_id)}
                aria-label={`Replay ${info.label}`}
                title={run && i < 9 ? `Shortcut: ${i + 1}` : undefined}
              >
                {active ? <LoaderCircle className="animate-spin" /> : <Play />}
                {active ? "Playing" : "Replay"}
              </Button>
            </div>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {replay && (
          <motion.div
            key={`${replay.caseId}-${replay.run.run_id}`}
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
          >
            <ReplayPanel
              replay={replay}
              elapsed={elapsed}
              onStop={stop}
              onRestart={() => start(replay.caseId)}
              onClose={() => {
                clear();
                setReplay(null);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function ReplayPanel({
  replay,
  elapsed,
  onStop,
  onRestart,
  onClose,
}: {
  replay: Replay;
  elapsed: number;
  onStop: () => void;
  onRestart: () => void;
  onClose: () => void;
}) {
  const { run, offsets, phase } = replay;
  const { cards } = useStore();
  const reduce = useReducedMotion();
  const logRef = useRef<HTMLOListElement>(null);

  const shown = phase === "done" ? run.log.length : offsets.filter((o) => o <= elapsed).length;
  const frac = phase === "done" ? 1 : Math.min(1, elapsed / DURATION_MS);
  const visible = run.log.slice(0, shown);

  // Documents processed: distinct documents read so far when the log names them; otherwise by time.
  const readDocs = new Set(run.log.filter((e) => e.step === "read" && e.doc_id).map((e) => e.doc_id));
  const docsDone =
    phase === "done"
      ? run.docs_total
      : readDocs.size > 0
        ? Math.min(
            run.docs_total,
            Math.round((new Set(visible.filter((e) => e.step === "read" && e.doc_id).map((e) => e.doc_id)).size / readDocs.size) * run.docs_total),
          )
        : Math.floor(run.docs_total * frac);
  const tick = (n: number) => (phase === "done" ? n : Math.floor(n * frac));

  const counters = [
    { label: "Follow-ups", value: tick(run.items_found) },
    { label: "Caught by second check", value: tick(run.caught_by_auditor) },
    { label: "Fixed by itself", value: tick(run.repaired) },
    { label: "Already scheduled", value: tick(run.already_done) },
    { label: "Used your lessons", value: tick(run.rules_applied) },
    { label: "Ready for you", value: tick(run.cards) },
  ];
  const cardFor = (docId?: string) =>
    docId ? (cards.find((c) => c.doc_id === docId && c.run_id === run.run_id) ?? null) : null;

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [shown, reduce]);

  const current = visible[visible.length - 1];
  const status =
    phase === "done"
      ? "Replay finished"
      : phase === "stopped"
        ? "Replay stopped"
        : current
          ? plainLog(current, cardFor(current.doc_id))
          : "Getting the reports and what it learned from you";

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-2">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px]",
            phase === "running" && "border-primary/40 text-primary",
            phase === "done" && "border-ok/40 text-ok",
            phase === "stopped" && "border-border text-muted-foreground",
          )}
        >
          {phase === "running" ? (
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
          ) : (
            <span className={cn("size-1.5 rounded-full", phase === "done" ? "bg-ok" : "bg-muted-foreground")} />
          )}
          {phase === "running" ? "Playing" : phase === "done" ? "Finished" : "Stopped"}
        </span>
        <span className="text-[13px] font-medium">{caseLabelOf(replay.caseId)}</span>
        <span className="text-[11px] text-muted-foreground">Replay, sped up</span>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {formatDuration(elapsed)} / {formatDuration(DURATION_MS)}
          </span>
          {phase === "running" ? (
            <Button size="xs" variant="ghost" onClick={onStop} title="Shortcut: Esc">
              <Square className="fill-current" />
              Stop
            </Button>
          ) : (
            <>
              <Button size="xs" variant="ghost" onClick={onRestart}>
                <RotateCcw />
                Replay again
              </Button>
              <Button size="xs" variant="ghost" onClick={onClose} aria-label="Close replay">
                Close
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[280px_1fr]">
        <div className="flex flex-col gap-4 border-b border-border p-3 lg:border-r lg:border-b-0">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between text-[11px] text-muted-foreground">
              <span>Reports read</span>
              <span className="text-foreground tabular-nums">
                {docsDone} of {run.docs_total}
              </span>
            </div>
            <Progress
              value={run.docs_total ? (docsDone / run.docs_total) * 100 : frac * 100}
              aria-label="Reports read"
              className="[&_[data-slot=progress-indicator]]:transition-[width] [&_[data-slot=progress-indicator]]:duration-150"
            />
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
            {counters.map((c) => (
              <div key={c.label} className="flex flex-col gap-0.5">
                <dt className="text-[11px] text-muted-foreground">{c.label}</dt>
                <dd className="text-[18px] leading-none font-medium tabular-nums">{c.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex min-w-0 flex-col">
          <p className="truncate border-b border-border px-3 py-2 text-[12px] text-muted-foreground" aria-live="polite">
            {status}
          </p>
          <ol ref={logRef} className="h-60 overflow-y-auto px-1 py-1 [overscroll-behavior:contain]">
            {visible.length === 0 && (
              <li className="flex h-full items-center justify-center text-[12px] text-muted-foreground">
                Starting
              </li>
            )}
            {visible.map((e, i) => (
              <motion.li
                key={`${e.at}-${i}`}
                initial={reduce ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="flex h-8 items-center gap-2 rounded-md px-2 text-[12.5px]"
              >
                <StepGlyph step={e.step} />
                <span className="min-w-0 flex-1 truncate">{plainLog(e, cardFor(e.doc_id))}</span>
              </motion.li>
            ))}
          </ol>
          {phase === "done" && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
              <span className="text-[12px] text-muted-foreground">
                <span className="text-foreground tabular-nums">{run.cards}</span>{" "}
                {run.cards === 1 ? "report is" : "reports are"} ready for you.
              </span>
              <div className="ml-auto flex items-center gap-1.5">
                <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={`/runs/${run.run_id}`} />}>
                  See every step
                </Button>
                <Button size="sm" nativeButton={false} render={<Link href={inboxHref({ caseId: replay.caseId })} />}>
                  Review these reports
                  <ArrowRight />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
