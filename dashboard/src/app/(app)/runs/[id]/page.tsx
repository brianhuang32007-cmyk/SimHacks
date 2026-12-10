import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { getCards, getCases, getRules, getRun, getRuns } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { ApprovalCard, Rule, Run } from "@/lib/types";
import { RunStatus } from "@/components/runs/runs-table";
import { StepGlyph, StepLabel } from "@/components/runs/step-glyph";
import {
  caseLabel,
  caseShort,
  formatClock,
  formatDateTime,
  formatDuration,
  formatOffset,
  inboxHref,
  runDuration,
  rulesLoadedFor,
  usesOfRule,
} from "@/components/runs/run-utils";

// Sample data is static, so every run page is generated at build time.
export function generateStaticParams() {
  return getRuns().map((r) => ({ id: r.run_id }));
}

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
    { label: "Documents read", value: run.docs_total, sub: "in full" },
    { label: "Follow-ups found", value: run.items_found, sub: `${run.cards} ${run.cards === 1 ? "card" : "cards"}` },
    { label: "Buried", value: buried, sub: "not in the impression", tone: buried ? "text-buried" : undefined },
    { label: "Caught by auditor", value: run.caught_by_auditor, sub: "missed by the finder" },
    {
      label: "Repaired",
      value: run.repaired,
      sub: `of ${run.quotes_rejected} ${run.quotes_rejected === 1 ? "quote" : "quotes"} rejected`,
    },
    { label: "Already ordered", value: run.already_done, sub: "no duplicate order" },
    { label: "Rules applied", value: run.rules_applied, sub: `${run.rules_loaded} loaded` },
  ];

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-2 border-b border-border bg-background/95 px-6 text-[13px] backdrop-blur-sm">
        <Link
          href="/runs"
          className="rounded text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          Runs
        </Link>
        <span className="text-muted-foreground/50">/</span>
        <h1 className="font-mono font-medium tabular-nums">{run.run_id}</h1>
        <span className="ml-2">
          <RunStatus status={run.status} />
        </span>
        <Link
          href={inboxHref({ caseId: run.case_id })}
          className="ml-auto inline-flex h-7 items-center gap-1 rounded-md border border-border px-2.5 text-[12px] outline-none transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 active:translate-y-px"
        >
          Open {caseShort(run.case_id)} inbox
          <ArrowUpRight className="size-3.5" />
        </Link>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-6">
        <div className="flex flex-col gap-1">
          <p className="text-[15px] font-medium">
            {caseShort(run.case_id)} · {caseLabel(cases, run.case_id)}
          </p>
          <p className="text-[12px] text-muted-foreground">
            Started <span className="font-mono tabular-nums">{formatDateTime(run.started_at)}</span>
            {run.finished_at && (
              <>
                {" "}· took <span className="font-mono tabular-nums">{formatDuration(runDuration(run))}</span>
              </>
            )}
            {run.needs_review > 0 && (
              <>
                {" "}· <span className="text-soon">{run.needs_review} need the doctor to read</span>
              </>
            )}
          </p>
        </div>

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
        Run log{" "}
        <span className="ml-1 font-mono text-[11px] text-muted-foreground tabular-nums">{run.log.length}</span>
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
            const body = (
              <>
                <span className="w-14 shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums" title={formatClock(e.at)}>
                  {formatOffset(run.started_at, e.at)}
                </span>
                <span className="relative flex flex-col items-center self-stretch">
                  <span className={cn("absolute top-0 bottom-0 w-px bg-border", i === 0 && "top-1/2", last && "bottom-1/2")} />
                  <StepGlyph step={e.step} className="relative my-auto" />
                </span>
                <StepLabel step={e.step} />
                <span className="min-w-0 flex-1 py-2 leading-snug">{e.detail}</span>
                {e.doc_id && (
                  <span
                    className={cn(
                      "flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums",
                      card ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {card ? card.card_id : e.doc_id}
                    {card && <ArrowUpRight className="size-3 text-muted-foreground" />}
                  </span>
                )}
              </>
            );
            const row = "flex min-h-9 items-center gap-3 px-3 text-[12px]";
            return (
              <li key={`${e.at}-${i}`}>
                {card ? (
                  <Link
                    href={inboxHref({ caseId: card.case_id, cardId: card.card_id })}
                    className={cn(
                      row,
                      "outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent",
                    )}
                    aria-label={`${e.detail}. Open card ${card.card_id}`}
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
        What this run learned and applied
      </h2>

      <div className="flex flex-col rounded-lg border border-border bg-card">
        <h3 className="border-b border-border px-3 py-2 text-[11px] text-muted-foreground">
          Loaded at start · <span className="font-mono tabular-nums">{loaded.length}</span>
        </h3>
        {loaded.length === 0 ? (
          <p className="px-3 py-4 text-[12px] text-muted-foreground">
            The Rulebook was empty when this run started, so the agent used the report&apos;s own timing.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {loaded.map((rule) => {
              const uses = usesOfRule(runCards, rule.rule_id);
              return (
                <li key={rule.rule_id} className="flex flex-col gap-1.5 px-3 py-2.5">
                  <div className="flex items-start gap-2">
                    <span className="mt-px shrink-0 whitespace-nowrap rounded border border-border px-1 font-mono text-[10px] tabular-nums">
                      {rule.rule_id}
                    </span>
                    <p className="text-[12px] leading-snug">{rule.rule}</p>
                  </div>
                  {uses.length === 0 ? (
                    <p className="pl-1 text-[11px] text-muted-foreground">Loaded, no document matched it.</p>
                  ) : (
                    <ul className="flex flex-col gap-1">
                      {uses.map(({ card, effect }) => (
                        <li key={card.card_id}>
                          <Link
                            href={inboxHref({ caseId, cardId: card.card_id })}
                            className="flex flex-col rounded-md px-1 py-1 outline-none transition-colors duration-150 hover:bg-accent/60 focus-visible:bg-accent"
                          >
                            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              Applied on <span className="font-mono text-foreground tabular-nums">{card.card_id}</span>
                              <span className="truncate">{card.patient_label}</span>
                            </span>
                            <span className="text-[12px]">{effect}</span>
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
          Learned from this run&apos;s cards · <span className="font-mono tabular-nums">{learned.length}</span>
        </h3>
        {learned.length === 0 ? (
          <p className="flex items-start gap-2 px-3 py-4 text-[12px] text-muted-foreground">
            <BookOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            No rules yet. An edit or rejection with a note on one of these cards becomes a rule for the next run.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {learned.map((rule) => (
              <li key={rule.rule_id} className="flex flex-col gap-1 px-3 py-2.5">
                <span className="text-[11px] text-muted-foreground">
                  <span className="font-mono tabular-nums">{rule.rule_id}</span> from{" "}
                  <span className="font-mono tabular-nums">{rule.learned_from}</span>
                </span>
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
