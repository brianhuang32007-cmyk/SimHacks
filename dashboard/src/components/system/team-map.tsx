"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/*
 * The team, following Brian's workflow map (public/workflow-map.html), which is a plan.
 * `live` is true only where a matching workflow or block exists in ../sim (see sim/README.md):
 * General Manager blocks Retrieve context, Finder, Auditor, Check document, Writer; the Action
 * Manager; the Tracking Monitor; the Learning Manager and its lesson writer; Improvement Scorer;
 * Legal Researcher; On Upload. Everything else is planned.
 */

type Kind = "claude" | "code";
interface Worker {
  name: string;
  kind: Kind;
  about: string;
  live: boolean;
}
interface Manager {
  name: string;
  code: string;
  job: string;
  startedBy: string;
  live: boolean;
  note?: string;
  workers: Worker[];
}

const RUN_WAYS: { name: string; about: string; live: boolean }[] = [
  {
    name: "On upload",
    about: "The moment a report, result, booking or correction is saved, it runs for that item only.",
    live: true,
  },
  {
    name: "On schedule",
    about:
      "Every day at the busy points: before clinic opens, after the day's reports are signed, and more often for cases near their due date.",
    live: true,
  },
  {
    name: "Always on",
    about:
      "A background monitor checks every few minutes for stuck cases, failed steps and unanswered reviews. Code only. It wakes a manager only when needed.",
    live: true,
  },
];

const MANAGERS: Manager[] = [
  {
    name: "Intake manager",
    code: "W1",
    job: "Reads each new report and finds every follow-up the radiologist wrote. Each one becomes its own case.",
    startedBy: "General Manager, on upload",
    live: false,
    note: "Its live workers run inside the General Manager today.",
    workers: [
      { name: "Finder", kind: "claude", live: true, about: "Reads the whole report and lists every follow-up, each with its exact quote." },
      { name: "Auditor", kind: "claude", live: true, about: "Reads the same report on its own, without seeing the Finder's answer." },
      { name: "Arbitrator", kind: "claude", live: false, about: "Called only when the two lists disagree. Cannot settle a clinical doubt." },
      { name: "Quote checker", kind: "code", live: true, about: "Confirms each quote is in the report word for word." },
      { name: "Timing reader", kind: "code", live: false, about: "Turns “in six months” into dates. Unclear timing goes to a person." },
    ],
  },
  {
    name: "Reconciliation manager",
    code: "W2",
    job: "Compares each case with the patient's orders, bookings and results. Works out where it stands and who owns it.",
    startedBy: "Intake and Tracking",
    live: false,
    workers: [
      { name: "Record matcher", kind: "code", live: false, about: "Finds the order, booking and result that belong to this case. Never guesses." },
      { name: "State keeper", kind: "code", live: false, about: "Works out the case's state from the records, never from a model's opinion." },
      { name: "Owner finder", kind: "code", live: false, about: "Names the team responsible, or sends the case to the review queue." },
      { name: "Investigator", kind: "claude", live: false, about: "Called only when code cannot match the records. Explains what conflicts." },
      { name: "Review package writer", kind: "claude", live: true, about: "Writes the worklist card and a draft message. Sends nothing." },
    ],
  },
  {
    name: "Action manager",
    code: "W3",
    job: "Carries out one administrative fix that is already authorized, such as rebooking a cancelled appointment, and proves it happened.",
    startedBy: "Reconciliation",
    live: true,
    workers: [
      { name: "Permission checker", kind: "code", live: true, about: "Confirms the fix is authorized for this patient, this case and this moment." },
      { name: "Dispatcher", kind: "code", live: true, about: "Performs the fix once in the sandbox, with a key that prevents repeats." },
      { name: "Receipt checker", kind: "code", live: true, about: "Reads the result back. Retries up to three times, then escalates." },
    ],
  },
  {
    name: "Tracking manager",
    code: "W4",
    job: "Runs on the daily schedule and from the background monitor. Re-checks the cases that are due and sends changed ones back to Reconciliation.",
    startedBy: "General Manager, on schedule",
    live: true,
    workers: [
      { name: "Event checker", kind: "code", live: false, about: "Ignores repeats and out-of-date events. Conflicts go to a person." },
      { name: "Due-case sweeper", kind: "code", live: true, about: "Picks the open cases whose next check date has arrived." },
    ],
  },
  {
    name: "Learning manager",
    code: "W5",
    job: "Keeps the memory every other manager works from. Updates each patient's history, stores corrections as examples, researches legal and policy questions, and measures whether the fleet is getting better.",
    startedBy: "General Manager, after every run",
    live: true,
    workers: [
      { name: "Context updater", kind: "claude", live: false, about: "After every run and decision, adds what happened to that patient's history, with its source." },
      { name: "Retriever", kind: "code", live: true, about: "Searches the three libraries and returns the pieces most relevant to the case in hand." },
      { name: "Lesson writer", kind: "claude", live: true, about: "Turns each reviewer correction into a stored example with its reason, for similar cases later." },
      { name: "Legal researcher", kind: "claude", live: true, about: "Finds the privacy, consent and safety sources that apply to a planned step, and quotes them." },
      { name: "Memory checker", kind: "code", live: false, about: "Keeps each patient's history separate, rejects entries with no source, and stops report text from becoming an instruction." },
      { name: "Improvement scorer", kind: "code", live: true, about: "Compares results before and after. Fewer corrections means better. Rolls memory back if results get worse." },
    ],
  },
];

const HANDOFFS: [string, string, string][] = [
  ["Intake", "Reconciliation", "each case"],
  ["Reconciliation", "Action", "an authorized fix"],
  ["Tracking", "Reconciliation", "cases that are due"],
];

const MEMORY: [string, string][] = [
  ["Patient history", "One per patient, each entry with its source, kept separate from every other patient."],
  ["Past corrections", "What the fleet proposed, what the reviewer changed, and why."],
  ["Legal and policy sources", "Privacy, consent and safety sources, plus the site's own policies, kept current by a person."],
];

const PEOPLE: [string, string][] = [
  ["Clinician", "Decides anything clinical: unclear recommendations, missing orders, the final sign-off."],
  ["Navigator", "Owns open cases on the worklist and authorizes an administrative fix."],
  ["Reviewer", "Corrects the fleet's output. Each correction goes to the Learning manager."],
  ["Compliance lead", "Rules on legal and policy questions, using the sources the Legal researcher quotes."],
];

export function TeamHierarchy() {
  return (
    <div className="flex flex-col gap-8">
      <Legend />

      <Tier label="When it runs" count="3 ways">
        <div className="grid gap-3 md:grid-cols-3">
          {RUN_WAYS.map((w) => (
            <Box key={w.name}>
              <BoxTitle live={w.live}>{w.name}</BoxTitle>
              <Body>{w.about}</Body>
            </Box>
          ))}
        </div>
      </Tier>

      <Tier label="Main agent" count="1">
        <Box className="border-primary/40">
          <BoxTitle live>General Manager</BoxTitle>
          <Body>
            Makes sure every follow-up a radiologist wrote is tracked until it is done, or a named person
            owns it. It hands each job to the right manager and collects every manager&apos;s report into
            one run report. The routing is code, not an AI model.
          </Body>
        </Box>
      </Tier>

      <Tier label="Managers and their workers" count="5 managers, 21 workers">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {MANAGERS.map((m) => (
            <ManagerCard key={m.name} m={m} />
          ))}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-muted-foreground">
          {HANDOFFS.map(([from, to, what]) => (
            <li key={from + to} className="inline-flex items-center gap-1.5">
              <span className="text-foreground">{from}</span>
              <ArrowRight className="size-3 text-muted-foreground/60" aria-label="sends" />
              <span className="text-foreground">{to}</span>
              <span>&middot; {what}</span>
            </li>
          ))}
          <li className="inline-flex items-center gap-1.5">
            <span className="text-foreground">Learning</span>
            <ArrowRight className="size-3 text-primary/70" aria-label="gives" />
            <span className="text-foreground">every manager</span>
            <span>&middot; its context, first</span>
          </li>
        </ul>
      </Tier>

      <div className="grid gap-8 lg:grid-cols-2">
        <Tier label="Shared memory" count="3 libraries">
          <dl className="flex flex-col gap-2.5">
            {MEMORY.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-dashed border-border bg-muted/40 px-3.5 py-2.5">
                <dt className="text-[13px] font-medium">{k}</dt>
                <dd className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </Tier>
        <Tier label="Who decides" count="4 people">
          <dl className="flex flex-col gap-2.5">
            {PEOPLE.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-primary/40 bg-primary/10 px-3.5 py-2.5">
                <dt className="text-[13px] font-medium text-primary">{k}</dt>
                <dd className="mt-0.5 text-[12.5px] leading-relaxed text-muted-foreground">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-[12px] leading-relaxed text-muted-foreground">
            Claude reads and proposes. Code checks every rule and makes every change. People make every
            clinical decision.
          </p>
        </Tier>
      </div>

      <div className="flex flex-col gap-1.5 border-t border-border pt-4 text-[12px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <span>Also live in Sim: when you approve a card, it starts the Action manager.</span>
        <a href="/workflow-map.html" className="inline-flex w-fit items-center gap-1 text-[13px] text-primary hover:underline">
          Open Brian&apos;s full workflow map <ArrowRight className="size-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}

function ManagerCard({ m }: { m: Manager }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="flex flex-col rounded-lg border border-border bg-card px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-[13px] font-medium">{m.name}</h4>
        <span className="font-mono text-[11px] text-muted-foreground">{m.code}</span>
      </div>
      <div className="mt-1">
        <Mark live={m.live} />
      </div>
      <Body className="mt-2">{m.job}</Body>
      <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
        Started by <span className="text-foreground">{m.startedBy}</span>
      </p>
      {m.note && <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{m.note}</p>}

      <div className="mt-3 border-t border-border pt-2.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between rounded text-[11.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>{m.workers.length} workers</span>
          <span className="inline-flex items-center gap-1">
            {open ? "Less" : "Details"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
          </span>
        </button>
        <ul className="mt-2 flex flex-col gap-2">
          {m.workers.map((w) => (
            <li key={w.name}>
              <div className="flex items-center gap-1.5">
                <Dot live={w.live} />
                <span className="min-w-0 flex-1 text-[12.5px] leading-snug">{w.name}</span>
                <KindChip kind={w.kind} />
              </div>
              {open && (
                <p className="mt-0.5 pl-3 text-[11.5px] leading-relaxed text-muted-foreground">{w.about}</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <KindChip kind="claude" /> reads and proposes
      </span>
      <span className="inline-flex items-center gap-1.5">
        <KindChip kind="code" /> checks and writes
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Dot live /> Live in Sim
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Dot live={false} /> Planned
      </span>
    </div>
  );
}

function Tier({ label, count, children }: { label: string; count: string; children: ReactNode }) {
  return (
    <div id={label.toLowerCase().replace(/\s+/g, "-")} className="scroll-mt-6">
      <div className="mb-2.5 flex items-baseline gap-2">
        <h3 className="text-[13px] font-medium">{label}</h3>
        <span className="text-[12px] text-muted-foreground">{count}</span>
      </div>
      {children}
    </div>
  );
}

function Box({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-lg border border-border bg-card px-3.5 py-3", className)}>{children}</div>;
}

function BoxTitle({ live, children }: { live: boolean; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h4 className="text-[13px] font-medium">{children}</h4>
      <Mark live={live} />
    </div>
  );
}

function Body({ className, children }: { className?: string; children: ReactNode }) {
  return <p className={cn("mt-1 text-[12.5px] leading-relaxed text-muted-foreground", className)}>{children}</p>;
}

function Mark({ live }: { live: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px]", live ? "text-primary" : "text-muted-foreground")}>
      <Dot live={live} />
      {live ? "Live in Sim" : "Planned"}
    </span>
  );
}

function Dot({ live }: { live: boolean }) {
  return (
    <span
      title={live ? "Live in Sim" : "Planned"}
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        live ? "bg-primary" : "border border-muted-foreground/60",
      )}
    />
  );
}

function KindChip({ kind }: { kind: Kind }) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded px-1 py-px text-[9.5px] font-medium tracking-wide leading-4",
        kind === "claude" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {kind === "claude" ? "CLAUDE" : "CODE"}
    </span>
  );
}
