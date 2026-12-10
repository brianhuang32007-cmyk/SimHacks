"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { buttonVariants } from "@/components/ui/button";
import { inboxHref, isTypingTarget, modalOpen } from "@/components/inbox/model";
import { useStore } from "@/lib/store";
import type { Run } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ActivityFeed } from "./activity-feed";
import { Panel, Ticker, headerLinkClass } from "./atoms";
import { activityFeed, deriveStats, getLatestRun, recentRules, urgentQueue, type OverviewStats } from "./derive";
import { KeyNumbers, keyNumbers } from "./key-numbers";
import { LearningPanel } from "./learning-panel";
import { NeedsYou } from "./needs-you";
import { Pipeline } from "./pipeline";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function OverviewView() {
  const { cards, rules } = useStore();
  const router = useRouter();
  const run = useMemo(() => getLatestRun(), []);
  const stats = useMemo(() => deriveStats(run, cards, rules), [run, cards, rules]);
  const strip = useMemo(() => keyNumbers(stats), [stats]);
  // Same scope as the headline and the sidebar: the latest run's case only.
  const queue = useMemo(
    () => urgentQueue(run ? cards.filter((c) => c.case_id === run.case_id) : cards),
    [run, cards],
  );
  const feed = useMemo(() => activityFeed(cards), [cards]);
  const learned = useMemo(() => recentRules(rules, cards), [rules, cards]);

  useEffect(() => {
    const targets: Record<string, string> = {
      i: inboxHref({ caseId: run?.case_id }),
      r: run ? `/runs/${run.run_id}` : "/runs",
      l: "/rules",
      ...Object.fromEntries(strip.map((k, i) => [String(i + 1), k.href])),
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      if (isTypingTarget(e.target) || modalOpen()) return;
      const href = targets[e.key];
      if (!href) return;
      e.preventDefault();
      router.push(href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, run, strip]);

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-border bg-background/95 px-6 backdrop-blur-sm">
        <h1 className="text-[13px] font-medium">Overview</h1>
        <AgentStatus run={run} />
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-6">
        <Summary stats={stats} />

        <Panel
          title="How Frontpage handles each report"
          action={
            <Link href={run ? `/runs/${run.run_id}` : "/runs"} className={headerLinkClass}>
              Watch it work
            </Link>
          }
        >
          <Pipeline stats={stats} />
        </Panel>

        <KeyNumbers items={strip} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <NeedsYou queue={queue.slice(0, 8)} total={queue.length} />
          <LearningPanel uses={learned} total={rules.length} />
        </div>

        <ActivityFeed entries={feed} latestRunId={run?.run_id ?? null} />

        <p className="pb-2 text-[11px] text-muted-foreground/80">
          Shortcuts: 1–4 open a number, i to start reviewing, r to watch it work, l for what it learned, ⌘K for
          everything.
        </p>
      </div>
    </div>
  );
}

const STATUS: Record<"idle" | Run["status"], { label: string; dot: string }> = {
  idle: { label: "Waiting for reports", dot: "bg-muted-foreground/60" },
  completed: { label: "Up to date", dot: "bg-ok" },
  running: { label: "Reading reports", dot: "bg-primary" },
  failed: { label: "Stopped, needs a look", dot: "bg-urgent" },
};

function AgentStatus({ run }: { run: Run | null }) {
  const s = STATUS[run?.status ?? "idle"];
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2.5 text-[12px]">
      <span className="inline-flex h-6 items-center gap-1.5 rounded-md border border-border px-2">
        <span className="relative flex size-1.5">
          {run?.status === "running" && (
            <span className="absolute inset-0 animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" />
          )}
          <span className={cn("relative size-1.5 rounded-full", s.dot)} />
        </span>
        <span className="font-medium">Frontpage</span>
        <span className="text-muted-foreground">{s.label}</span>
      </span>
    </div>
  );
}

function Summary({ stats }: { stats: OverviewStats }) {
  if (!stats.run) {
    return (
      <section className="flex flex-col gap-1">
        <p className="text-[20px] leading-7 font-medium">Nothing to review yet</p>
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          When new test reports arrive, Frontpage reads each one and this page fills in.
        </p>
      </section>
    );
  }
  const { waiting } = stats;
  return (
    <section className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-[20px] leading-7 font-medium">
          {waiting > 0 ? (
            <>
              <Ticker value={waiting} /> {waiting === 1 ? "report needs" : "reports need"} your review
            </>
          ) : (
            "You are all caught up"
          )}
        </p>
        <p className="max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
          Frontpage read all {plural(stats.docsRead, "report", "reports")} from the{" "}
          {stats.caseLabel.replace(/^Week/, "week")} and checked every follow-up. Nothing is ordered or sent until you
          approve it.
        </p>
      </div>
      <Link
        href={inboxHref({ caseId: stats.run.case_id })}
        title="Shortcut: i"
        className={cn(buttonVariants({ size: "sm" }), "gap-2")}
      >
        Start reviewing
      </Link>
    </section>
  );
}
