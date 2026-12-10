"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { Chip } from "@/components/inbox/glyphs";
import { inboxHref } from "@/components/inbox/model";
import { EmptyState, Panel, headerLinkClass } from "./atoms";
import { caseLabel, type RuleUse } from "./derive";

function appliedLine(use: RuleUse) {
  if (use.cards.length === 0) return <span>Not applied yet. The next matching document will use it.</span>;
  const cases = [...new Set(use.cards.map((c) => c.case_id))].map(caseLabel);
  const first = use.cards[0];
  return (
    <span>
      Applied to{" "}
      <Link
        href={inboxHref({ caseId: first.case_id, card: first.card_id })}
        className="rounded-sm text-foreground/80 underline decoration-border underline-offset-2 outline-none transition-colors duration-150 hover:text-foreground hover:decoration-foreground/40 focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        {first.patient_label}
      </Link>
      {use.cards.length > 1 && (
        <>
          {" "}
          and <span className="font-mono tabular-nums">{use.cards.length - 1}</span> more
        </>
      )}{" "}
      in {cases.join(", ")}
    </span>
  );
}

export function LearningPanel({ uses, total }: { uses: RuleUse[]; total: number }) {
  return (
    <Panel
      title="Learning"
      count={total}
      action={
        <Link href="/rules" className={headerLinkClass}>
          Rulebook
          <Kbd className="h-4 min-w-4 font-mono text-[10px]">l</Kbd>
        </Link>
      }
    >
      {uses.length === 0 ? (
        <EmptyState icon={<BookOpen />} title="No rules yet">
          When you edit or reject a card, the Learner saves your reason as a rule and the next run applies it.
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {uses.map((use) => (
            <li key={use.rule.rule_id} className="flex flex-col gap-1.5 px-3.5 py-3">
              <div className="flex items-center gap-2">
                <Chip tone="rule">{use.rule.rule_id}</Chip>
                {!use.rule.active && <Chip>Paused</Chip>}
                <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
                  from {use.rule.learned_from}
                </span>
              </div>
              <blockquote className="border-l-2 border-primary/50 pl-2.5 text-[12.5px] leading-snug text-foreground">
                {use.rule.doctor_feedback}
              </blockquote>
              <p className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">{use.rule.rule}</p>
              <p className="text-[11px] text-muted-foreground">{appliedLine(use)}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
