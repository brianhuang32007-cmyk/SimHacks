import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getCards, getCases, getRules, getRun, getRuns } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { ApprovalCard, Rule, Run } from "@/lib/types";
import { RunStatus } from "@/components/runs/runs-table";
import { StepGlyph } from "@/components/runs/step-glyph";
import { plainLog } from "@/components/runs/plain-log";
import {
  caseLabel,
  formatClock,
  formatDate,
  inboxHref,
  plainDuration,
  plainEffect,
  runDuration,
  rulesLoadedFor,
  usesOfRule,
} from "@/components/runs/run-utils";

/** "minute 7" from the start of the run. */
function minuteMark(startIso: string, iso: string): string {
  const s = Math.max(0, Math.round((new Date(iso).getTime() - new Date(startIso).getTime()) / 1000));
  return `${Math.floor(s / 60)} min`;
}

// Sample data is static, so every run page is generated at build time.
export function generateStaticParams() {
  return getRuns().map((r) => ({ id: r.run_id }));
}

// Every known run is prerendered above; an unknown id may block briefly before showing 404.
export const instant = false;

export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const { id } = await params;
  const run = getRun(id);
  if (!run) notFound();

  const cases = getCases();
  const allCards = getCards();
  const runCards = allCards.filter((c) => c.run_id === run.run_id);
  const rules = getRules();
  const loaded = rulesLoadedFor(run, rules);
  const learned = rules.filter((r) => runCards.some((c) => c.card_id === r.learned_from));
  const buried = runCards.reduce((n, c) => n + c.items.filter((i) => !i.in_impression).length, 0);
  const cardForDoc = (docId?: string) =>
    docId
      ? (runCards.find((c) => c.doc_id === docId) ?? allCards.find((c) => c.doc_id === docId) ?? null)
      : null;

  const metrics: { label: string; value: number; sub?: string; tone?: string }[] = [
    { label: "Reports read", value: run.docs_total, sub: "start to finish" },
    { label: "Follow-ups", value: run.items_found },
    { label: "Not in summary", value: buried, sub: "found deep in the report", tone: buried ? "text-buried" : undefined },
    { label: "Caught by second check", value: run.caught_by_auditor, sub: "missed on the first read" },
    { label: "Fixed by itself", value: run.repaired, sub: "mistakes caught and fixed" },
    { label: "Already scheduled", value: run.already_done, sub: "no new order needed" },
    { label: "Used your lessons", value: run.rules_applied, sub: "set your way" },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-background/95 px-6 text-[13px] backdrop-blur-sm">
        <Link
          href="/runs"
          className="rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Agent runs
        </Link>
        <span className="text-muted-foreground/50">/</span>
        <h1 className="font-medium">{caseLabel(cases, run.case_id)}</h1>
        {run.status !== "completed" && (
          <span className="ml-2">
            <RunStatus status={run.status} />
          </span>
        )}
        <Link
          href={inboxHref({ caseId: run.case_id })}
          className="ml-auto inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 text-[12px] outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 active:translate-y-px"
        >
          Review these reports
          <ArrowUpRight className="size-3.5" />
        </Link>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-6">
        <p className="text-[13px] leading-relaxed text-muted-foreground">
          Started {formatDate(run.started_at)}
          {run.finished_at && <> and took {plainDuration(runDuration(run))}</>}.
          {run.needs_review > 0 && (
            <span className="text-soon">
              {" "}
              {run.needs_review} {run.needs_review === 1 ? "report needs" : "reports need"} you to read carefully.
            </span>
          )}
        </p>

        <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-4 lg:grid-cols-7">
          {metrics.map((m, i) => (
            <div
              key={m.label}
              className={cn(
                "flex flex-col gap-1.5 border-border px-4 py-3",
                i > 0 && "lg:border-l",
                "max-lg:border-b",
              )}
            >
              <dt className="text-[11px] text-muted-foreground">{m.label}</dt>
              <dd className={cn("font-mono text-[24px] leading-none font-medium tabular-nums", m.tone)}>{m.value}</dd>
              {m.sub && <dd className="text-[11px] text-muted-foreground">{m.sub}</dd>}
            </div>
          ))}
        </dl>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Timeline run={run} cardForDoc={cardForDoc} />
          <RulesColumn loaded={loaded} learned={learned} runCards={runCards} caseId={run.case_id} />
        </div>
      </div>
    </div>
  );
}

function Timeline({ run, cardForDoc }: { run: Run; cardForDoc: (docId?: string) => ApprovalCard | null }) {
  return (
    <section aria-labelledby="log-heading" className="flex min-w-0 flex-col gap-2">
      <h2 id="log-heading" className="text-[13px] font-medium">
        Step by step
      </h2>
      {run.log.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-[12px] text-muted-foreground">
          This run recorded no steps.
        </p>
      ) : (
        <ol className="relative rounded-lg border border-border bg-card py-1">
          {run.log.map((e, i) => {
            const card = cardForDoc(e.doc_id);
            const last = i === run.log.length - 1;
            const sentence = plainLog(e, card);
            const body = (
              <>
                <span className="w-14 shrink-0 text-[11px] text-muted-foreground tabular-nums" title={formatClock(e.at)}>
                  {minuteMark(run.started_at, e.at)}
                </span>
                <span className="relative flex flex-col items-center self-stretch">
                  <span className={cn("absolute top-0 bottom-0 w-px bg-border", i === 0 && "top-1/2", last && "bottom-1/2")} />
                  <StepGlyph step={e.step} className="relative my-auto" />
                </span>
                <span className="min-w-0 flex-1 py-2 leading-relaxed">{sentence}</span>
                {card && (
                  <span className="flex shrink-0 items-center gap-1 text-[11.5px] text-muted-foreground">
                    {!sentence.includes(card.patient_label.split(",")[0]) && card.patient_label.split(",")[0]}
                    <ArrowUpRight className="size-3" />
                  </span>
                )}
              </>
            );
            const row = "flex min-h-9 items-center gap-3 px-3 text-[12.5px]";
            return (
              <li key={`${e.at}-${i}`}>
                {card ? (
                  <Link
                    href={inboxHref({ caseId: card.case_id, cardId: card.card_id })}
                    className={cn(
                      row,
                      "outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent",
                    )}
                    aria-label={`${sentence} Open ${card.patient_label}`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={row}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function RulesColumn({
  loaded,
  learned,
  runCards,
  caseId,
}: {
  loaded: Rule[];
  learned: Rule[];
  runCards: ApprovalCard[];
  caseId: string;
}) {
  return (
    <section aria-labelledby="rules-heading" className="flex flex-col gap-2">
      <h2 id="rules-heading" className="text-[13px] font-medium">
        Learned from your edits
      </h2>

      <div className="flex flex-col rounded-lg border border-border bg-card">
        <h3 className="border-b border-border px-3 py-2 text-[11px] text-muted-foreground">Used this time</h3>
        {loaded.length === 0 ? (
          <p className="px-3 py-4 text-[12px] leading-relaxed text-muted-foreground">
            Nothing was learned yet, so Frontpage followed each report&apos;s own timing.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {loaded.map((rule) => {
              const uses = usesOfRule(runCards, rule.rule_id);
              return (
                <li key={rule.rule_id} className="flex flex-col gap-1.5 px-3 py-2.5">
                  <p className="text-[12px] leading-relaxed">{rule.rule}</p>
                  {uses.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground">No report needed it this time.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {uses.map(({ card, effect }) => (
                        <li key={card.card_id}>
                          <Link
                            href={inboxHref({ caseId, cardId: card.card_id })}
                            className="flex flex-col rounded-md px-1 py-1 outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent"
                          >
                            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="truncate text-foreground">{card.patient_label}</span>
                            </span>
                            <span className="text-[12px]">{plainEffect(effect)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex flex-col rounded-lg border border-border bg-card">
        <h3 className="border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
          Learned from these reports
        </h3>
        {learned.length === 0 ? (
          <p className="flex items-start gap-2 px-3 py-4 text-[12px] leading-relaxed text-muted-foreground">
            <BookOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Nothing yet. When you change one of these cards and say why, Frontpage uses it next time.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {learned.map((rule) => (
              <li key={rule.rule_id} className="flex flex-col gap-1 px-3 py-2.5">
                <blockquote className="border-l-2 border-border pl-2 text-[12px] text-muted-foreground">
                  “{rule.doctor_feedback}”
                </blockquote>
                <p className="text-[12px]">{rule.rule}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
