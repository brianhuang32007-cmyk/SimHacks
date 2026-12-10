"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  BookOpen,
  ClipboardCheck,
  FileText,
  Radar,
  ScanEye,
  Search,
  Send,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { inboxHref } from "@/components/inbox/model";
import { cn } from "@/lib/utils";
import { Ticker } from "./atoms";
import { activeAgent, type AgentKey, type OverviewStats } from "./derive";

interface AgentNode {
  key: AgentKey;
  name: string;
  job: string; // short, always visible
  sentence: string; // full job, on hover
  icon: LucideIcon;
  value: ReactNode;
  metric: ReactNode;
  href: string;
  tone?: string;
}

function nodes(s: OverviewStats): AgentNode[] {
  const run = s.run;
  const runHref = run ? `/runs/${run.run_id}` : "/runs";
  const caseId = run?.case_id;
  const dash = run ? null : "–";
  return [
    {
      key: "reader",
      name: "Reader",
      job: "Reads every report in full",
      sentence: "Opens each report and reads every part of it, not only the summary at the top.",
      icon: FileText,
      value: dash ?? s.docsRead,
      metric: s.docsRead === 1 ? "report read" : "reports read",
      href: "/documents",
    },
    {
      key: "finder",
      name: "Finder",
      job: "Finds each follow-up",
      sentence: "Lists every follow-up the radiologist or lab asked for, with the exact sentence it came from.",
      icon: Search,
      value: dash ?? s.itemsFound,
      metric: "follow-ups",
      href: runHref,
    },
    {
      key: "auditor",
      name: "Auditor",
      job: "Reads it a second time",
      sentence: "Reads the report again on its own and catches follow-ups the first read missed.",
      icon: ScanEye,
      value: dash ?? s.caughtByAuditor,
      metric: "more caught",
      href: runHref,
      tone: s.caughtByAuditor > 0 ? "text-buried" : undefined,
    },
    {
      key: "checker",
      name: "Checker",
      job: "Checks quotes and dates",
      sentence: "Matches each quote to the report word for word, works out due dates, and looks for tests already scheduled. Fixes anything that fails.",
      icon: ShieldCheck,
      value: dash ?? s.repaired,
      metric: s.repaired === 1 ? "mistake fixed" : "mistakes fixed",
      href: runHref,
    },
    {
      key: "preparer",
      name: "Preparer",
      job: "Drafts order and email",
      sentence: "Writes a one-line summary, the order, a calm email to the patient and a booking request.",
      icon: ClipboardCheck,
      value: dash ?? s.cardsPrepared,
      metric: "ready for you",
      href: inboxHref({ caseId }),
    },
    {
      key: "doctor",
      name: "You",
      job: "Approve with one click",
      sentence: "You approve, change or decline each one. Nothing is sent before you approve.",
      icon: UserRound,
      value: dash ?? s.waiting,
      metric: "to review",
      href: inboxHref({ caseId }),
      tone: s.waiting > 0 ? "text-primary" : undefined,
    },
    {
      key: "sender",
      name: "Sender",
      job: "Sends what you approve",
      sentence: "Only after you approve: places the order, emails the patient and asks for a booking.",
      icon: Send,
      value: dash ?? s.approved,
      metric: "sent",
      href: inboxHref({ view: "done", caseId }),
    },
    {
      key: "tracker",
      name: "Tracker",
      job: "Follows up until done",
      sentence: "Checks that each approved follow-up actually happens, and reminds the patient if it does not.",
      icon: Radar,
      value: dash ?? s.openFollowUps,
      metric: "still open",
      href: inboxHref({ view: "done", caseId }),
    },
    {
      key: "learner",
      name: "Learner",
      job: "Learns from your edits",
      sentence: "When you change a card and say why, it remembers the lesson and uses it on the next reports.",
      icon: BookOpen,
      value: s.rulesLearned,
      metric: s.rulesLearned === 1 ? "lesson" : "lessons",
      href: "/rules",
    },
  ];
}

// Stage bands above the node row, as column spans of the 9 nodes.
const STAGES = [
  { label: "Frontpage reads and checks", span: 5 },
  { label: "You decide", span: 1 },
  { label: "After you approve", span: 2 },
  { label: "Next time", span: 1 },
];

export function Pipeline({ stats }: { stats: OverviewStats }) {
  const list = nodes(stats);
  const active = activeAgent(stats.run);
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[1040px] px-3.5 pt-3 pb-3.5">
        <div className="mb-2 grid grid-cols-9 gap-x-4">
          {STAGES.map((st) => (
            <div key={st.label} style={{ gridColumn: `span ${st.span}` }} className="flex items-center gap-2">
              <span className="text-[11px] whitespace-nowrap text-muted-foreground">{st.label}</span>
              <span aria-hidden className="h-px flex-1 bg-border/70" />
            </div>
          ))}
        </div>
        <ol className="grid grid-cols-9 gap-x-4" aria-label="Agent pipeline">
          {list.map((node, i) => (
            <li key={node.key} className="relative">
              <Node node={node} active={active === node.key} />
              {i < list.length - 1 && <Connector dashed={node.key === "doctor" || node.key === "tracker"} />}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** A thin arrow across the gap to the next node. Dashed where the hand-off waits on the doctor. */
function Connector({ dashed }: { dashed: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 8"
      className="absolute top-3 -right-4 z-0 h-2 w-4 text-border"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
    >
      <path d="M0 4h14" strokeDasharray={dashed ? "2 2" : undefined} />
      <path d="M11.5 1.5 14.5 4l-3 2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Node({ node, active }: { node: AgentNode; active: boolean }) {
  const human = node.key === "doctor";
  const Icon = node.icon;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            href={node.href}
            aria-label={`${node.name}: ${node.sentence}`}
            className={cn(
              "group relative z-10 flex h-full flex-col rounded-lg border px-2.5 pt-2 pb-2.5 outline-none",
              "transition-[background-color,border-color,transform] duration-150 ease-out",
              "focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98]",
              human
                ? "border-primary/40 bg-primary/[0.06] hover:border-primary/60 hover:bg-primary/10"
                : "border-border bg-background hover:border-foreground/20 hover:bg-accent/60",
            )}
          />
        }
      >
        <span className="flex items-center gap-1.5">
          <Icon
            aria-hidden
            strokeWidth={1.75}
            className={cn("size-3.5 shrink-0", human ? "text-primary" : "text-muted-foreground")}
          />
          <span className="whitespace-nowrap text-[12px] font-medium">{node.name}</span>
          {active ? (
            <span className="relative ml-auto flex size-1.5" aria-label="Working now">
              <span className="absolute inset-0 animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" />
              <span className="relative size-1.5 rounded-full bg-primary" />
            </span>
          ) : null}
        </span>
        {/* Two fixed lines, so every node's number sits on the same baseline. */}
        <span className="mt-0.5 line-clamp-2 h-[30px] text-[11px] leading-[15px] text-muted-foreground">{node.job}</span>
        <Ticker value={node.value} className={cn("mt-1.5 text-[20px] leading-6 font-medium", node.tone)} />
        <span className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{node.metric}</span>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-64 text-[12px] leading-snug">
        {node.sentence}
      </TooltipContent>
    </Tooltip>
  );
}
