"use client";

import Link from "next/link";
import { Activity } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { StepGlyph, STEP_META } from "@/components/runs/step-glyph";
import { formatDay, inboxHref, relativeTime } from "@/components/inbox/model";
import { EmptyState, Panel, headerLinkClass, useNow } from "./atoms";
import type { FeedEntry } from "./derive";

export function ActivityFeed({ entries, latestRunId }: { entries: FeedEntry[]; latestRunId: string | null }) {
  const now = useNow();
  return (
    <Panel
      title="Activity"
      action={
        <Link href={latestRunId ? `/runs/${latestRunId}` : "/runs"} className={headerLinkClass}>
          Open latest run
          <Kbd className="h-4 min-w-4 font-mono text-[10px]">r</Kbd>
        </Link>
      }
    >
      {entries.length === 0 ? (
        <EmptyState icon={<Activity />} title="No agent activity yet">
          Each run logs what it read, found, checked and repaired. Entries appear here as soon as a run starts.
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
                  <span className="min-w-0 flex-1 truncate text-[12.5px] text-foreground/90">{e.detail}</span>
                  {e.card ? (
                    <span className="hidden shrink-0 truncate text-[11px] text-muted-foreground md:block">
                      {e.card.patient_label}
                    </span>
                  ) : null}
                  <span className="hidden w-20 shrink-0 text-right font-mono text-[11px] text-muted-foreground/80 tabular-nums sm:block">
                    {e.run_id}
                  </span>
                  <time
                    dateTime={e.at}
                    title={formatDay(e.at)}
                    className="w-12 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums"
                  >
                    {relativeTime(e.at, now)}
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
