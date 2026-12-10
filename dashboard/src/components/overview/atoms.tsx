"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

// A shared clock that ticks every 30 s. The server snapshot is null, so prerendered HTML never
// depends on the current time and hydration matches; the client fills in times after mount.
let now: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 30_000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  if (now === null) now = Date.now();
  return now;
}

export function useNow(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

/** A number that slides in briefly when its value changes; still on first paint. */
export function Ticker({ value, className }: { value: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={cn("relative inline-flex overflow-hidden font-mono tabular-nums", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={String(value)}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: "40%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: "-40%" }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Panel({
  title,
  count,
  action,
  className,
  children,
}: {
  title: string;
  count?: number;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-lg border border-border bg-card", className)}>
      <header className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-3.5">
        <h2 className="text-[12px] font-medium">{title}</h2>
        {count !== undefined && (
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{count}</span>
        )}
        {action && <div className="ml-auto flex items-center">{action}</div>}
      </header>
      {children}
    </section>
  );
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="m-3 flex flex-1 flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-6 py-8 text-center">
      <span className="mb-1 text-muted-foreground [&_svg]:size-4">{icon}</span>
      <p className="text-[12px] font-medium">{title}</p>
      {children && <div className="max-w-xs text-[12px] text-muted-foreground">{children}</div>}
    </div>
  );
}

/** Small ghost link used in panel headers: label, optional key hint, arrow. */
export const headerLinkClass =
  "group/link inline-flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[12px] text-muted-foreground outline-none transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 active:bg-accent/70";
