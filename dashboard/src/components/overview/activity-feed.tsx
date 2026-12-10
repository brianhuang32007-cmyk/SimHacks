"use client";

import Link from "next/link";
import { Activity } from "lucide-react";
import { StepGlyph, STEP_META } from "@/components/runs/step-glyph";
import { plainLog, timeAgo } from "@/components/runs/plain-log";
import { formatDay, inboxHref } from "@/components/inbox/model";
import { EmptyState, Panel, headerLinkClass, useNow } from "./atoms";
import type { FeedEntry } from "./derive";

export function ActivityFeed({ entries, latestRunId }: { entries: FeedEntry[]; latestRunId: string | null }) {
  const now = useNow();
  return (
    <Panel
      title="Recent activity"
      action={
        <Link href={latestRunId ? `/runs/${latestRunId}` : "/runs"} className={headerLinkClass} title="Shortcut: r">
          See everything it did
        </Link>
      }
    >
      {entries.length === 0 ? (
        <EmptyState icon={<Activity />} title="Nothing yet">
          What Frontpage reads, finds and fixes shows up here as soon as new reports arrive.
        </EmptyState>
      ) : (
        <ol className="py-1">
          {entries.map((e) => {
            const href = e.card ? inboxHref({ caseId: e.card.case_id, card: e.card.card_id }) : `/runs/${e.run_id}`;
            return (
              <li key={e.key}>
                <Link
                  href={href}
                  className="group flex h-8 items-center gap-3 px-3.5 outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset active:bg-accent"
                >
                  <StepGlyph step={e.step} />
                  <span className="sr-only">{(STEP_META[e.step] ?? STEP_META.plan).label}:</span>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground/90">
                    {plainLog(e, e.card)}
                  </span>
                  <time
                    dateTime={e.at}
                    title={formatDay(e.at)}
                    className="w-24 shrink-0 text-right text-[11.5px] text-muted-foreground"
                  >
                    {timeAgo(e.at, now)}
                  </time>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
