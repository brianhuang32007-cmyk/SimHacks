"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import type { CaseInfo, Run } from "@/lib/types";
import { caseLabel, caseShort, formatDateTime, formatDuration, runDuration } from "./run-utils";
import { useHotkeys } from "./use-hotkeys";

export function RunStatus({ status }: { status: Run["status"] }) {
  const tone =
    status === "completed" ? "bg-ok" : status === "failed" ? "bg-urgent" : "bg-primary animate-pulse";
  const label = status === "completed" ? "Completed" : status === "failed" ? "Failed" : "Running";
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]">
      <span className={cn("size-1.5 rounded-full", tone)} aria-hidden />
      <span className={cn(status === "failed" && "text-urgent")}>{label}</span>
    </span>
  );
}

const NUM_COLS: { key: keyof Run; label: string; title: string }[] = [
  { key: "docs_total", label: "Docs", title: "Documents read" },
  { key: "cards", label: "Cards", title: "Approval cards prepared" },
  { key: "caught_by_auditor", label: "Auditor", title: "Follow-ups only the auditor caught" },
  { key: "repaired", label: "Repaired", title: "Quotes rejected by the check, then repaired" },
  { key: "rules_applied", label: "Rules", title: "Rules applied" },
];

export function RunsTable({ runs, cases }: { runs: Run[]; cases: CaseInfo[] }) {
  const router = useRouter();
  const sorted = [...runs].sort((a, b) => b.started_at.localeCompare(a.started_at));
  const [sel, setSel] = useState(-1);

  const focusRow = (i: number) => {
    setSel(i);
    document.querySelector<HTMLElement>(`[data-run-row="${i}"]`)?.focus();
  };
  useHotkeys({
    j: () => sorted.length && focusRow(Math.min(sorted.length - 1, sel + 1)),
    k: () => sorted.length && focusRow(Math.max(0, sel - 1)),
  });

  return (
    <section aria-labelledby="runs-heading" className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 id="runs-heading" className="text-[13px] font-medium">
          All runs <span className="ml-1 font-mono text-[11px] text-muted-foreground tabular-nums">{runs.length}</span>
        </h2>
        <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
          <Kbd>j</Kbd>
          <Kbd>k</Kbd> move <Kbd>↵</Kbd> open
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-6 py-10 text-center">
          <p className="text-[13px]">No runs yet</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            A run appears here when the agent processes a case. Use Run case above to replay one.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[760px] border-collapse text-[12px]">
            <thead>
              <tr className="h-8 border-b border-border text-left text-[11px] text-muted-foreground">
                <th className="px-3 font-normal">Run</th>
                <th className="px-3 font-normal">Case</th>
                <th className="px-3 font-normal">Status</th>
                <th className="px-3 font-normal">Started</th>
                <th className="px-3 text-right font-normal">Duration</th>
                {NUM_COLS.map((c) => (
                  <th key={c.key} className="px-3 text-right font-normal" title={c.title}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((run, i) => {
                const open = () => router.push(`/runs/${run.run_id}`);
                return (
                  <tr
                    key={run.run_id}
                    data-run-row={i}
                    tabIndex={0}
                    aria-label={`Open run ${run.run_id}`}
                    onClick={open}
                    onFocus={() => setSel(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") open();
                    }}
                    className={cn(
                      "h-9 cursor-pointer border-b border-border outline-none transition-colors duration-150 last:border-b-0 hover:bg-accent/60 focus-visible:bg-accent focus-visible:shadow-[inset_2px_0_0_var(--primary)]",
                      sel === i && "bg-accent/40",
                    )}
                  >
                    <td className="px-3 font-mono text-[12px] tabular-nums">{run.run_id}</td>
                    <td className="px-3">
                      <span>{caseShort(run.case_id)}</span>
                      <span className="ml-2 text-muted-foreground">{caseLabel(cases, run.case_id)}</span>
                    </td>
                    <td className="px-3">
                      <RunStatus status={run.status} />
                    </td>
                    <td className="px-3 font-mono text-muted-foreground tabular-nums">
                      {formatDateTime(run.started_at)}
                    </td>
                    <td className="px-3 text-right font-mono text-muted-foreground tabular-nums">
                      {run.status === "running" ? "—" : formatDuration(runDuration(run))}
                    </td>
                    {NUM_COLS.map((c) => {
                      const v = run[c.key] as number;
                      return (
                        <td
                          key={c.key}
                          className={cn(
                            "px-3 text-right font-mono tabular-nums",
                            v === 0 && "text-muted-foreground/60",
                          )}
                        >
                          {v}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
