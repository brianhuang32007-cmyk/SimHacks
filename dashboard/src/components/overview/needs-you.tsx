"use client";

import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Chip, UrgencyGlyph } from "@/components/inbox/glyphs";
import { inboxHref } from "@/components/inbox/model";
import { dueBy } from "@/components/runs/plain-log";
import type { ApprovalCard } from "@/lib/types";
import { EmptyState, Panel, headerLinkClass } from "./atoms";

export function NeedsYou({ queue, total }: { queue: ApprovalCard[]; total: number }) {
  return (
    <Panel
      title="Needs you"
      count={total}
      action={
        <Link href={inboxHref({})} className={headerLinkClass} title="Shortcut: i">
          See all
        </Link>
      }
    >
      {queue.length === 0 ? (
        <EmptyState icon={<CircleCheck />} title="Nothing waits for you">
          You have decided on every report. Approved follow-ups are tracked until done.
        </EmptyState>
      ) : (
        <ul className="py-1">
          {queue.map((card) => (
            <li key={card.card_id}>
              <Link
                href={inboxHref({ caseId: card.case_id, card: card.card_id })}
                className="group flex h-9 items-center gap-3 px-3.5 outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset active:bg-accent"
              >
                <UrgencyGlyph urgency={card.urgency} />
                <span className="w-32 shrink-0 truncate text-[12.5px] font-medium">{card.patient_label}</span>
                <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground group-hover:text-foreground/80">
                  {withoutName(card)}
                </span>
                {card.status === "needs_review" && <Chip tone="soon">Read carefully</Chip>}
                <span className="hidden w-28 shrink-0 text-right text-[12px] text-muted-foreground tabular-nums sm:block">
                  {dueBy(card)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {total > queue.length && (
        <Link
          href={inboxHref({})}
          className="mt-auto flex h-8 items-center border-t border-border px-3.5 text-[12px] text-muted-foreground outline-none transition-colors duration-150 hover:bg-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
        >
          <span className="font-mono tabular-nums">{total - queue.length}</span>&nbsp;more to review
        </Link>
      )}
    </Panel>
  );
}

// The name column already names the patient, so the summary starts at the finding.
function withoutName(card: ApprovalCard): string {
  const name = card.patient_label.split(",")[0].trim();
  for (const prefix of [`${name}'s `, `${name}’s `, `${name} `]) {
    if (card.summary.startsWith(prefix)) {
      const rest = card.summary.slice(prefix.length);
      return rest.charAt(0).toUpperCase() + rest.slice(1);
    }
  }
  return card.summary;
}
