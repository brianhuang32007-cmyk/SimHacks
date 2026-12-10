// Small visual atoms for inbox rows and the detail pane.
import {
  Ambulance,
  FileHeart,
  FileOutput,
  FlaskConical,
  Microscope,
  ScanLine,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { CardStatus, DocType, Urgency } from "@/lib/types";
import { URGENCY_LABEL } from "./model";

/** Linear-style priority glyph: a filled tile for urgent, bars for soon and routine. */
export function UrgencyGlyph({ urgency, className }: { urgency: Urgency; className?: string }) {
  if (urgency === "urgent") {
    return (
      <svg viewBox="0 0 16 16" aria-label={URGENCY_LABEL[urgency]} role="img" className={cn("size-3.5 shrink-0 text-urgent", className)}>
        <rect x="1" y="1" width="14" height="14" rx="3.5" fill="currentColor" />
        <rect x="7.1" y="4" width="1.8" height="5.2" rx="0.9" fill="var(--background)" />
        <rect x="7.1" y="10.4" width="1.8" height="1.8" rx="0.9" fill="var(--background)" />
      </svg>
    );
  }
  const filled = urgency === "soon" ? 3 : 1;
  return (
    <svg
      viewBox="0 0 16 16"
      aria-label={URGENCY_LABEL[urgency]}
      role="img"
      className={cn("size-3.5 shrink-0", urgency === "soon" ? "text-soon" : "text-routine", className)}
    >
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={2 + i * 4.5}
          y={10 - i * 3.5}
          width="3"
          height={4 + i * 3.5}
          rx="1"
          fill="currentColor"
          opacity={i < filled ? 1 : 0.28}
        />
      ))}
    </svg>
  );
}

const DOC_ICONS: Record<DocType, LucideIcon> = {
  imaging: ScanLine,
  lab: FlaskConical,
  pathology: Microscope,
  discharge: FileOutput,
  specialist_letter: FileHeart,
  ed_note: Ambulance,
};

export function DocTypeIcon({ type, className }: { type: DocType; className?: string }) {
  const Icon = DOC_ICONS[type] ?? ScanLine;
  return <Icon aria-hidden className={cn("size-3.5 shrink-0 text-muted-foreground", className)} strokeWidth={1.75} />;
}

type Tone = "buried" | "muted" | "rule" | "ok" | "urgent" | "soon";

const TONES: Record<Tone, string> = {
  buried: "bg-buried/12 text-buried",
  muted: "bg-muted text-muted-foreground",
  rule: "border border-border text-foreground/80 font-mono",
  ok: "bg-ok/12 text-ok",
  urgent: "bg-urgent/12 text-urgent",
  soon: "bg-soon/12 text-soon",
};

export function Chip({ tone = "muted", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-[18px] shrink-0 items-center gap-1 rounded-[5px] px-1.5 text-[11px] leading-none font-medium whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const STATUS_DOT: Record<CardStatus, string> = {
  waiting: "bg-primary",
  needs_review: "bg-soon",
  approved: "bg-ok",
  edited: "bg-ok",
  rejected: "bg-muted-foreground",
  already_done: "bg-routine",
};

export function StatusDot({ status, className }: { status: CardStatus; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-1.5 shrink-0 rounded-full", STATUS_DOT[status], className)} />;
}
