"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Chip } from "@/components/inbox/glyphs";
import { inboxHref } from "@/components/inbox/model";
import { EmptyState, Panel, headerLinkClass } from "./atoms";
import type { RuleUse } from "./derive";

function appliedLine(use: RuleUse) {
  const k = use.cards.length;
  if (k === 0) return <span>Not used yet. The next matching report will use it.</span>;
  const first = use.cards[0];
  return (
    <Link
      href={inboxHref({ caseId: first.case_id, card: first.card_id })}
      className="rounded-sm underline decoration-border underline-offset-2 outline-none transition-colors duration-150 hover:text-foreground hover:decoration-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/60"
    >
      Used on {k} {k === 1 ? "report" : "reports"} this week
    </Link>
  );
}

export function LearningPanel({ uses, total }: { uses: RuleUse[]; total: number }) {
  return (
    <Panel
      title="Learned from your edits"
      count={total}
      action={
        <Link href="/rules" className={headerLinkClass} title="Shortcut: l">
          See all
        </Link>
      }
    >
      {uses.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="Nothing learned yet">
          When you change a card and say why, Frontpage remembers it and does it your way next time.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {uses.map((use) => (
            <li key={use.rule.rule_id} className="flex flex-col gap-1.5 px-3.5 py-3">
              <blockquote className="border-l-2 border-primary/50 pl-2.5 text-[13px] leading-relaxed text-foreground">
                “{use.rule.doctor_feedback}”
              </blockquote>
              <p className="line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{use.rule.rule}</p>
              <p className="flex items-center gap-2 text-[11.5px] text-muted-foreground">
                {appliedLine(use)}
                {!use.rule.active && <Chip>Off</Chip>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
