"use client";

import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { Chip, UrgencyGlyph } from "@/components/inbox/glyphs";
import { inboxHref, isBuried, shortDueWindow } from "@/components/inbox/model";
import type { ApprovalCard } from "@/lib/types";
import { EmptyState, Panel, headerLinkClass } from "./atoms";

export function NeedsYou({ queue, total }: { queue: ApprovalCard[]; total: number }) {
  return (
    <Panel
      title="Needs you"
      count={total}
      action={
        <Link href={inboxHref({})} className={headerLinkClass}>
          View all
          <Kbd className="h-4 min-w-4 font-mono text-[10px]">i</Kbd>
        </Link>
      }
    >
      {queue.length === 0 ? (
        <EmptyState icon={<CircleCheck />} title="Nothing waits for you">
          Every card from the latest run has a decision. Approved follow-ups are tracked until done.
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
                  {card.summary}
                </span>
                {card.status === "needs_review" && <Chip tone="soon">Needs review</Chip>}
                {isBuried(card) && <Chip tone="buried">Buried</Chip>}
                <span className="hidden w-28 shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums sm:block">
                  {shortDueWindow(card)}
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
          <span className="font-mono tabular-nums">{total - queue.length}</span>&nbsp;more waiting in the inbox
        </Link>
      )}
    </Panel>
  );
}
