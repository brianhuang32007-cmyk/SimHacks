"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { inboxHref } from "@/components/inbox/model";
import { cn } from "@/lib/utils";
import { Ticker } from "./atoms";
import type { OverviewStats } from "./derive";

export interface KeyNumber {
  label: string;
  value: ReactNode;
  context: ReactNode;
  href: string;
  tone?: string;
}

export function keyNumbers(s: OverviewStats): KeyNumber[] {
  const caseId = s.run?.case_id;
  const has = !!s.run;
  return [
    {
      label: "Follow-ups found",
      value: has ? s.itemsFound : "–",
      context: has ? `in ${s.docsRead} ${s.docsRead === 1 ? "document" : "documents"}, read in full` : "No run yet",
      href: inboxHref({ caseId }),
    },
    {
      label: "Buried outside the impression",
      value: has ? s.buried : "–",
      context: has ? (
        <>
          <span className="font-mono tabular-nums">{Math.round(s.buriedShare * 100)}%</span> of follow-ups found
        </>
      ) : (
        "No run yet"
      ),
      href: inboxHref({ view: "buried", caseId }),
      tone: s.buried > 0 ? "text-buried" : undefined,
    },
    {
      label: "Caught only by the Auditor",
      value: has ? s.caughtByAuditor : "–",
      context: has ? "the Finder missed these on its first read" : "No run yet",
      href: s.run ? `/runs/${s.run.run_id}` : "/runs",
    },
    {
      label: "Rules applied in this run",
      value: has ? s.rulesApplied : "–",
      context: has ? (
        <>
          of <span className="font-mono tabular-nums">{s.rulesLoaded}</span> {s.rulesLoaded === 1 ? "rule" : "rules"}{" "}
          loaded from your edits
        </>
      ) : (
        "No run yet"
      ),
      href: "/rules",
    },
  ];
}

export function KeyNumbers({ items }: { items: KeyNumber[] }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-4">
      {items.map((k, i) => (
        <Link
          key={k.label}
          href={k.href}
          className={cn(
            "group relative flex min-w-0 flex-col gap-1 px-4 pt-3 pb-3.5 outline-none",
            "transition-colors duration-150 ease-out hover:bg-accent/50 focus-visible:bg-accent/50",
            "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset active:bg-accent/70",
            "border-border not-first:border-l max-lg:nth-3:border-l-0 max-lg:nth-[n+3]:border-t",
          )}
        >
          <span className="flex items-center gap-2">
            <span className="truncate text-[11px] text-muted-foreground">{k.label}</span>
            <ArrowUpRight
              aria-hidden
              className="ml-auto size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
            <Kbd className="h-4 min-w-4 font-mono text-[10px]">{i + 1}</Kbd>
          </span>
          <Ticker value={k.value} className={cn("text-[28px] leading-9 font-medium tracking-tight", k.tone)} />
          <span className="truncate text-[12px] text-muted-foreground">{k.context}</span>
        </Link>
      ))}
    </div>
  );
}
