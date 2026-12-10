"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { clockTime, formatDay, inboxHref, isTypingTarget, modalOpen } from "@/components/inbox/model";
import { useStore } from "@/lib/store";
import type { Run } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ActivityFeed } from "./activity-feed";
import { Panel, Ticker, headerLinkClass, useNow } from "./atoms";
import { activityFeed, caseLabel, deriveStats, getLatestRun, recentRules, urgentQueue, type OverviewStats } from "./derive";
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
        <p className="hidden truncate text-[12px] text-muted-foreground md:block">
          What the agents read, found and checked, and what waits for you.
        </p>
        <AgentStatus run={run} />
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 py-6">
        <Summary stats={stats} />

        <Panel
          title="Pipeline"
          action={
            <Link href={run ? `/runs/${run.run_id}` : "/runs"} className={headerLinkClass}>
              Replay this run
            </Link>
          }
        >
          <Pipeline stats={stats} />
        </Panel>

        <KeyNumbers items={strip} />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <NeedsYou queue={queue.slice(0, 5)} total={queue.length} />
          <LearningPanel uses={learned} total={rules.length} />
        </div>

        <ActivityFeed entries={feed} latestRunId={run?.run_id ?? null} />

        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 pb-2 text-[11px] text-muted-foreground">
          <Hint keys={["1", "4"]} range label="open a number" />
          <Hint keys={["i"]} label="inbox" />
          <Hint keys={["r"]} label="latest run" />
          <Hint keys={["l"]} label="rulebook" />
          <Hint keys={["⌘", "K"]} label="command menu" />
        </p>
      </div>
    </div>
  );
}

function Hint({ keys, label, range }: { keys: string[]; label: string; range?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {keys.map((k, i) => (
        <span key={k} className="inline-flex items-center gap-1">
          {range && i > 0 && <span aria-hidden>–</span>}
          <Kbd className="h-4 min-w-4 font-mono text-[10px]">{k}</Kbd>
        </span>
      ))}
      {label}
    </span>
  );
}

const STATUS: Record<"idle" | Run["status"], { label: string; dot: string }> = {
  idle: { label: "Idle", dot: "bg-muted-foreground/60" },
  completed: { label: "Idle", dot: "bg-muted-foreground/60" },
  running: { label: "Running", dot: "bg-primary" },
  failed: { label: "Last run failed", dot: "bg-urgent" },
};

function AgentStatus({ run }: { run: Run | null }) {
  const now = useNow();
  const s = STATUS[run?.status ?? "idle"];
  const when = run?.finished_at ?? run?.started_at ?? null;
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
      {run && when && (
        <span className="hidden items-center gap-1.5 text-muted-foreground lg:inline-flex">
          <span className="font-mono text-[11px] tabular-nums">{run.run_id}</span>
          <span aria-hidden>·</span>
          <span>{caseLabel(run.case_id)}</span>
          <span aria-hidden>·</span>
          <span>{run.status === "running" ? "started" : "finished"}</span>
          <time dateTime={when} className="font-mono text-[11px] text-foreground/80 tabular-nums">
            {formatDay(when, false)}
            {now !== null && ` ${clockTime(when)}`}
          </time>
        </span>
      )}
    </div>
  );
}

function Summary({ stats }: { stats: OverviewStats }) {
  if (!stats.run) {
    return (
      <section className="flex flex-col gap-1">
        <p className="text-[17px] leading-6 font-medium">No runs yet</p>
        <p className="text-[12.5px] text-muted-foreground">
          When a run starts, the agents read every document in the case and this page fills in step by step.
        </p>
      </section>
    );
  }
  const { waiting } = stats;
  return (
    <section className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-[17px] leading-6 font-medium">
          {waiting > 0 ? (
            <>
              <Ticker value={waiting} /> {waiting === 1 ? "card waits" : "cards wait"} for your approval
            </>
          ) : (
            "Nothing waits for your approval"
          )}
        </p>
        <p className="text-[12.5px] text-muted-foreground">
          The latest run read {plural(stats.docsRead, "document", "documents")} in full and found{" "}
          {plural(stats.itemsFound, "follow-up", "follow-ups")}.{" "}
          {stats.buried > 0 && (
            <>
              <span className="text-buried">
                {stats.buried} {stats.buried === 1 ? "was" : "were"} outside the impression
              </span>
              {stats.caughtByAuditor > 0 ? ", " : ". "}
            </>
          )}
          {stats.caughtByAuditor > 0 && (
            <>
              {stats.buried > 0 ? "and the Auditor" : "The Auditor"} caught {stats.caughtByAuditor} the Finder missed.
            </>
          )}
        </p>
      </div>
      <Link href={inboxHref({ caseId: stats.run.case_id })} className={cn(buttonVariants({ size: "sm" }), "gap-2")}>
        Review in inbox
        <Kbd className="h-4 min-w-4 bg-primary-foreground/15 font-mono text-[10px] text-primary-foreground">i</Kbd>
      </Link>
    </section>
  );
}
