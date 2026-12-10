import {
  BookOpen,
  CircleCheck,
  ClipboardCheck,
  FileText,
  ListTree,
  ScanEye,
  Search,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { RunLogEntry } from "@/lib/types";

type Step = RunLogEntry["step"];

export const STEP_META: Record<Step, { label: string; icon: LucideIcon; tone: string }> = {
  plan: { label: "Plan", icon: ListTree, tone: "text-muted-foreground" },
  read: { label: "Read", icon: FileText, tone: "text-muted-foreground" },
  find: { label: "Find", icon: Search, tone: "text-foreground" },
  audit: { label: "Audit", icon: ScanEye, tone: "text-buried" },
  verify: { label: "Verify", icon: ShieldCheck, tone: "text-ok" },
  repair: { label: "Repair", icon: Wrench, tone: "text-soon" },
  prepare: { label: "Prepare", icon: ClipboardCheck, tone: "text-foreground" },
  learn: { label: "Learn", icon: BookOpen, tone: "text-primary" },
  finish: { label: "Finish", icon: CircleCheck, tone: "text-ok" },
};

export function StepGlyph({ step, className }: { step: Step; className?: string }) {
  const meta = STEP_META[step] ?? STEP_META.plan;
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-border bg-card",
        meta.tone,
        className,
      )}
      aria-hidden
    >
      <Icon className="size-3" strokeWidth={2} />
    </span>
  );
}

export function StepLabel({ step }: { step: Step }) {
  return (
    <span className="w-14 shrink-0 font-mono text-[11px] text-muted-foreground">
      {(STEP_META[step] ?? STEP_META.plan).label.toLowerCase()}
    </span>
  );
}
