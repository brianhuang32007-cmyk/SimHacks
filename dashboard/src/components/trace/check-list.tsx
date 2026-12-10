"use client";

// Results of the checks code runs on the agent's output, grouped by attempt
// (attempt 2 is the re-check after the agent repaired its own output).
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CheckResult } from "@/lib/types";

export const CHECK_LABEL: Record<CheckResult["name"], string> = {
  quote_in_document: "Quote is in the document",
  due_date_math: "Due-date math",
  existing_order_lookup: "Existing orders",
  summary_length: "Summary length",
  email_safe_wording: "Patient email wording",
  rule_ids_exist: "Rule IDs exist",
  timing_change_has_rule: "Timing change has a rule",
};

export function checkLabel(name: CheckResult["name"]): string {
  return CHECK_LABEL[name] ?? name;
}

const ATTEMPT_LABEL: Record<CheckResult["attempt"], string> = {
  1: "First check",
  2: "Re-check after repair",
};

export interface CheckListProps {
  checks: CheckResult[];
  className?: string;
}

export function CheckList({ checks, className }: CheckListProps) {
  if (checks.length === 0) {
    return (
      <p className={cn("rounded-md border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground", className)}>
        No checks recorded for this card.
      </p>
    );
  }

  const attempts = ([1, 2] as const).filter((a) => checks.some((c) => c.attempt === a));

  return (
    <div className={cn("space-y-3", className)}>
      {attempts.map((attempt) => {
        const group = checks.filter((c) => c.attempt === attempt);
        const passed = group.filter((c) => c.pass).length;
        return (
          <div key={attempt}>
            <div className="mb-1 flex items-baseline justify-between text-[11px] text-muted-foreground">
              <span>{ATTEMPT_LABEL[attempt]}</span>
              <span className={cn("font-mono tabular-nums", passed < group.length && "text-urgent")}>
                {passed}/{group.length} passed
              </span>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {group.map((c, i) => (
                <li
                  key={`${c.name}-${i}`}
                  className={cn("flex items-start gap-2 px-2.5 py-1.5 text-xs", !c.pass && "bg-urgent/[0.06]")}
                >
                  {c.pass ? (
                    <Check className="mt-0.5 size-3.5 shrink-0 text-ok" aria-label="Passed" />
                  ) : (
                    <X className="mt-0.5 size-3.5 shrink-0 text-urgent" aria-label="Failed" />
                  )}
                  <p className="min-w-0 leading-5">
                    <span className="text-foreground" title={c.name}>
                      {checkLabel(c.name)}
                    </span>
                    {c.detail && <span className="ml-2 text-muted-foreground tabular-nums">{c.detail}</span>}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
