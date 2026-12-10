"use client";

import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { beforeAfter, caseOfCard, formatDate, inboxHref, usesOfRule } from "./run-utils";

const TEACH = "case-A";
const PROVE = "case-B";

/** Shows each rule the doctor taught on case A and every case B card it changed on its own. */
export function CaseLearningPanel() {
  const { rules, cards } = useStore();
  const taught = rules.filter((r) => caseOfCard(cards, r.learned_from) === TEACH);
  const provingCards = cards.filter((c) => c.case_id === PROVE);
  const appliedCount = taught.reduce((n, r) => n + usesOfRule(provingCards, r.rule_id).length, 0);

  return (
    <section aria-labelledby="learning-heading" className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border px-4 py-3">
        <h2 id="learning-heading" className="text-[15px] font-medium">
          Case A taught case B
        </h2>
        <p className="text-[12px] text-muted-foreground">
          Each correction the doctor made on case A became a rule. On case B the agent applied them without being told.
        </p>
        <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
          {taught.length} {taught.length === 1 ? "rule" : "rules"} · {appliedCount} applied on case B
        </span>
      </header>

      {taught.length === 0 ? (
        <div className="m-4 flex flex-col items-center gap-1.5 rounded-md border border-dashed border-border px-6 py-8 text-center">
          <BookOpen className="size-4 text-muted-foreground" aria-hidden />
          <p className="text-[13px]">No rules learned on case A yet</p>
          <p className="max-w-md text-[12px] text-muted-foreground">
            When the doctor edits or rejects a case A card and leaves a note, the agent turns it into a rule. Each
            case B card that rule changes will appear here.
          </p>
          <Link
            href={inboxHref({ caseId: TEACH })}
            className="mt-1 rounded text-[12px] text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Review case A cards
          </Link>
        </div>
      ) : (
        <ol className="divide-y divide-border">
          {taught.map((rule) => {
            const uses = usesOfRule(provingCards, rule.rule_id);
            return (
              <li
                key={rule.rule_id}
                className="grid gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)_16px_minmax(0,1.3fr)]"
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Case A · doctor wrote</span>
                  <blockquote className="border-l-2 border-border pl-3 text-[13px] leading-relaxed">
                    “{rule.doctor_feedback}”
                  </blockquote>
                  <Link
                    href={inboxHref({ caseId: TEACH, cardId: rule.learned_from })}
                    className="w-fit rounded font-mono text-[11px] text-muted-foreground tabular-nums outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    on card {rule.learned_from}
                  </Link>
                </div>

                <Arrow />

                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
                    Rule learned
                    <span className="rounded border border-border px-1 font-mono text-[10px] tabular-nums">
                      {rule.rule_id}
                    </span>
                    {!rule.active && <span className="text-soon">inactive</span>}
                  </span>
                  <p className="text-[13px] leading-relaxed">{rule.rule}</p>
                  <p className="text-[11px] text-muted-foreground">When: {rule.applies_when}</p>
                </div>

                <Arrow />

                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="text-[11px] text-muted-foreground">
                    Case B · applied to{" "}
                    <span className="font-mono tabular-nums">{uses.length}</span> {uses.length === 1 ? "card" : "cards"}
                  </span>
                  {uses.length === 0 ? (
                    <p className="rounded-md border border-dashed border-border px-3 py-2 text-[12px] text-muted-foreground">
                      Not applied yet. It will load at the start of the next case B run.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {uses.map(({ card, effect }) => {
                        const ba = beforeAfter(effect);
                        const item = card.items.find((i) => i.due_from || i.due_to);
                        return (
                          <li key={card.card_id}>
                            <Link
                              href={inboxHref({ caseId: PROVE, cardId: card.card_id })}
                              className="group flex flex-col gap-1 rounded-md border border-border px-3 py-2 outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
                            >
                              <span className="flex items-center gap-2 text-[12px]">
                                <span className="truncate font-medium">{card.patient_label}</span>
                                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                  {card.card_id}
                                </span>
                                <ArrowRight className="ml-auto size-3 text-muted-foreground opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100" />
                              </span>
                              {ba ? (
                                <span className="flex flex-wrap items-center gap-2 text-[12px]">
                                  <span className="text-[11px] text-muted-foreground">Report said</span>
                                  <span className="font-mono text-muted-foreground tabular-nums line-through decoration-muted-foreground/60">
                                    {ba.before}
                                  </span>
                                  <ArrowRight className="size-3 text-muted-foreground" aria-label="changed to" />
                                  <span className="font-mono font-medium text-foreground tabular-nums">{ba.after}</span>
                                </span>
                              ) : (
                                <span className="text-[12px] text-muted-foreground">{effect}</span>
                              )}
                              {item && (
                                <span className="text-[11px] text-muted-foreground">
                                  Due{" "}
                                  <span className="font-mono tabular-nums">
                                    {formatDate(item.due_from)} – {formatDate(item.due_to)}
                                  </span>
                                </span>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Arrow() {
  return (
    <div className={cn("hidden items-start justify-center pt-6 text-muted-foreground lg:flex")} aria-hidden>
      <ArrowRight className="size-3.5" />
    </div>
  );
}
