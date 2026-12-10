"use client";

import { useMemo, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, BookCheck, ChevronRight, Lock, ScanSearch, TextQuote } from "lucide-react";
import { useStore } from "@/lib/store";
import { activeRules, latestRun } from "./facts";
import { TeamHierarchy } from "./team-map";
import { ReportPipeline } from "./report-pipeline";

export function SystemView() {
  const { cards, rules, runs } = useStore();
  const run = useMemo(() => latestRun(runs), [runs]);
  const lessons = activeRules(rules).length;

  return (
    <div className="mx-auto flex w-full max-w-[1240px] flex-col gap-14 px-5 py-8 md:px-8 md:py-10">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[540px]">
          <h1 className="text-[22px] font-semibold tracking-tight">How Frontpage works</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
            It reads every report in full, finds follow-ups hidden outside the summary, proves each one
            in code, and waits for your approval.
          </p>
        </div>
        <dl className="flex flex-wrap gap-2 lg:shrink-0 lg:flex-nowrap">
          {run && <Chip value={run.docs_total} label="reports read in the latest run" />}
          {run && <Chip value={run.items_found} label="follow-ups found" />}
          <Chip value={lessons} label="lessons in memory" />
        </dl>
      </header>

      <Section
        title="The team"
        note="One main agent, 5 managers and 21 workers: 8 Claude agents and 13 code checkers. This is the team's plan; the dots show which parts already run in Sim."
      >
        <div className="rounded-xl border border-border p-5 md:p-7">
          <TeamHierarchy />
        </div>
      </Section>

      <Section
        title="Inside one report"
        note="The General Manager runs these nine steps for every report, side by side. Play walks a real card through them."
      >
        <ReportPipeline cards={cards} runs={runs} />
      </Section>

      <Section title="Why you can trust it">
        <ul className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 xl:grid-cols-4">
          <Trust icon={<Lock />} title="Nothing goes out before you approve">
            No message is sent and nothing is ordered until you click approve.
          </Trust>
          <Trust icon={<TextQuote />} title="Every quote is checked word for word">
            Code, not a model, confirms each quote appears in the report exactly as written.
          </Trust>
          <Trust icon={<ScanSearch />} title="Two independent reads">
            The second read never sees the first one&apos;s answer, so one miss is caught.
          </Trust>
          <Trust icon={<BookCheck />} title="Lessons are checked in code">
            Each lesson is a typed rule checked in code, and any change to timing must name the lesson
            behind it.
          </Trust>
        </ul>
      </Section>

      <Section title="How it learns">
        <LearnStrip />
      </Section>
    </div>
  );
}

function LearnStrip() {
  const { cards, rules, runs } = useStore();
  const run = latestRun(runs);
  const best = useMemo(() => {
    const scored = activeRules(rules).map((r) => ({
      rule: r,
      used: cards.filter(
        (c) => (!run || c.run_id === run.run_id) && c.rules_applied.some((a) => a.rule_id === r.rule_id),
      ).length,
    }));
    return scored.sort((a, b) => b.used - a.used)[0] ?? null;
  }, [cards, rules, run]);

  if (!best) {
    return (
      <p className="text-[13px] text-muted-foreground">
        No lessons yet. When you correct a card and say why, the lesson shows up here.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <ol className="grid items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_200px]">
        <LearnStep label="You wrote">
          <span className="text-foreground">&ldquo;{best.rule.doctor_feedback}&rdquo;</span>
        </LearnStep>
        <Arrow />
        <LearnStep label="It kept this lesson">
          <span className="text-foreground">{best.rule.rule}</span>
        </LearnStep>
        <Arrow />
        <LearnStep label="Next run">
          <span className="text-[20px] font-semibold tabular-nums text-foreground">{best.used}</span>{" "}
          <span>{best.used === 1 ? "card" : "cards"} used it in the latest run</span>
        </LearnStep>
      </ol>
      <Link
        href="/rules"
        className="inline-flex w-fit items-center gap-1 text-[13px] text-primary hover:underline"
      >
        See what it learned <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function Arrow() {
  return (
    <li aria-hidden className="hidden items-center text-muted-foreground/50 md:flex">
      <ChevronRight className="size-4" />
    </li>
  );
}

function LearnStep({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="rounded-lg border border-border bg-card px-4 py-3">
      <div className="mb-1.5 text-[11.5px] text-muted-foreground">{label}</div>
      <p className="text-[13px] leading-relaxed text-muted-foreground">{children}</p>
    </li>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section id={title.toLowerCase().replace(/\s+/g, "-")} className="flex scroll-mt-6 flex-col">
      <div className="mb-4">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {note && <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Chip({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex items-baseline gap-1.5 rounded-md border border-border px-2.5 py-1.5">
      <dt className="sr-only">{label}</dt>
      <dd className="text-[14px] font-medium tabular-nums">{value}</dd>
      <span aria-hidden className="text-[12px] text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

function Trust({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex flex-col gap-2 bg-background px-4 py-4">
      <span className="text-primary [&_svg]:size-4">{icon}</span>
      <span className="text-[13px] font-medium">{title}</span>
      <span className="text-[12.5px] leading-relaxed text-muted-foreground">{children}</span>
    </li>
  );
}
