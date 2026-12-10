"use client";

// The checks run on the prepared card, in plain words, grouped as the first check and the re-check
// after the system fixed its own output.
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CheckResult } from "@/lib/types";
import { plainDetail } from "@/components/document/plain";

export const CHECK_LABEL: Record<CheckResult["name"], string> = {
  quote_in_document: "Wording matches the report",
  due_date_math: "Due date calculated correctly",
  existing_order_lookup: "No duplicate order",
  summary_length: "Summary is short enough",
  email_safe_wording: "Patient message uses calm words",
  rule_ids_exist: "Follows what you taught it",
  timing_change_has_rule: "Follows what you taught it",
};

export function checkLabel(name: CheckResult["name"]): string {
  return CHECK_LABEL[name] ?? name;
}

const ATTEMPT_LABEL: Record<CheckResult["attempt"], string> = {
  1: "First check",
  2: "After fixing",
};

export interface CheckListProps {
  checks: CheckResult[];
  className?: string;
}

export function CheckList({ checks, className }: CheckListProps) {
  if (checks.length === 0) {
    return (
      <p className={cn("rounded-md border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground", className)}>
        No checks were recorded.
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
              <span className={cn("tabular-nums", passed < group.length && "text-urgent")}>
                {passed} of {group.length} passed
              </span>
            </div>
            <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
              {group.map((c, i) => (
                <li
                  key={`${c.name}-${i}`}
                  className={cn("flex items-start gap-2 px-2.5 py-2 text-xs", !c.pass && "bg-urgent/[0.06]")}
                >
                  {c.pass ? (
                    <Check className="mt-0.5 size-3.5 shrink-0 text-ok" aria-label="Passed" />
                  ) : (
                    <X className="mt-0.5 size-3.5 shrink-0 text-urgent" aria-label="Did not pass" />
                  )}
                  <div className="min-w-0 leading-5">
                    <p className="text-foreground">{checkLabel(c.name)}</p>
                    {c.detail && <p className="text-muted-foreground">{plainDetail(c.detail)}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
