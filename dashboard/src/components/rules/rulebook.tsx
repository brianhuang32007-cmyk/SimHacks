"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, X } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { caseOfCard, formatDateTime, inboxHref, usesOfRule } from "@/components/runs/run-utils";
import { useHotkeys } from "@/components/runs/use-hotkeys";

export function Rulebook() {
  const { rules, cards } = useStore();
  // Local override of the active flag; the backend will persist this later.
  const [activeOverride, setActiveOverride] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(-1);
  const searchRef = useRef<HTMLInputElement>(null);

  const isActive = (id: string, fallback: boolean) => activeOverride[id] ?? fallback;
  const toggle = (id: string, current: boolean) => setActiveOverride((m) => ({ ...m, [id]: !current }));

  const q = query.trim().toLowerCase();
  const shown = q
    ? rules.filter((r) =>
        [r.rule_id, r.rule, r.applies_when, r.doctor_feedback, r.learned_from].some((s) => s.toLowerCase().includes(q)),
      )
    : rules;
  const activeCount = rules.filter((r) => isActive(r.rule_id, r.active)).length;

  const focusRule = (i: number) => {
    setSel(i);
    document.querySelector<HTMLElement>(`[data-rule-row="${i}"]`)?.focus();
  };
  useHotkeys({
    "/": () => searchRef.current?.focus(),
    j: () => shown.length && focusRule(Math.min(shown.length - 1, sel + 1)),
    k: () => shown.length && focusRule(Math.max(0, sel - 1)),
    a: () => {
      const r = shown[sel];
      if (r) toggle(r.rule_id, isActive(r.rule_id, r.active));
    },
  });

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-12 items-center gap-3 border-b border-border bg-background/95 px-6 backdrop-blur-sm">
        <h1 className="text-[13px] font-medium">Rulebook</h1>
        <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {activeCount} active · {rules.length} total
        </span>
        <div className="relative ml-auto w-64 max-w-[45vw]">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQuery("");
                e.currentTarget.blur();
              }
            }}
            placeholder="Filter rules"
            aria-label="Filter rules"
            className="h-7 w-full rounded-md border border-border bg-card pr-8 pl-7 text-[12px] outline-none transition-colors duration-150 placeholder:text-muted-foreground hover:border-ring/40 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          <Kbd className="absolute top-1/2 right-1.5 h-4 -translate-y-1/2 text-[10px]">/</Kbd>
        </div>
      </header>

      <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="max-w-2xl text-[12px] text-muted-foreground">
            Every rule came from a doctor&apos;s edit or rejection note. The agent loads the active rules at the start of
            each run and records where it applied them.
          </p>
          <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground sm:flex">
            <Kbd>j</Kbd>
            <Kbd>k</Kbd> move <Kbd>a</Kbd> toggle active
          </span>
        </div>

        {rules.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-14 text-center">
            <BookOpen className="size-4 text-muted-foreground" aria-hidden />
            <p className="text-[13px]">No rules yet</p>
            <p className="max-w-md text-[12px] text-muted-foreground">
              Rules are learned from the doctor. When you edit a card or reject it and leave a note (for example
              &ldquo;She smokes. Bring the scan forward to 3-6 months.&rdquo;), the agent writes one rule from it and applies
              it on the next run.
            </p>
            <Link
              href="/inbox"
              className="mt-1 rounded text-[12px] text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              Go to the inbox
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <p className="text-[13px]">No rules match &ldquo;{query}&rdquo;</p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="inline-flex items-center gap-1 rounded text-[12px] text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <X className="size-3" /> Clear filter
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((rule, i) => {
              const active = isActive(rule.rule_id, rule.active);
              const uses = usesOfRule(cards, rule.rule_id);
              const cardsApplied = new Set(uses.map((u) => u.card.card_id)).size;
              const sourceCase = caseOfCard(cards, rule.learned_from);
              return (
                <li
                  key={rule.rule_id}
                  data-rule-row={i}
                  tabIndex={-1}
                  onFocus={() => setSel(i)}
                  className={cn(
                    "rounded-lg border border-border bg-card outline-none transition-colors duration-150 focus-visible:border-ring/60",
                    sel === i && "border-ring/40",
                    !active && "bg-transparent",
                  )}
                >
                  <div className="flex items-start gap-3 px-4 pt-3">
                    <span className="mt-0.5 rounded border border-border px-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                      {rule.rule_id}
                    </span>
                    <p
                      className={cn(
                        "min-w-0 flex-1 text-[13px] leading-relaxed font-medium transition-colors duration-150",
                        !active && "text-muted-foreground",
                      )}
                    >
                      {rule.rule}
                    </p>
                    <ActiveSwitch active={active} onToggle={() => toggle(rule.rule_id, active)} label={rule.rule_id} />
                  </div>

                  <div className="grid gap-3 px-4 pt-2 pb-3 pl-[52px] sm:grid-cols-2">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-muted-foreground">Applies when</span>
                      <span className="text-[12px]">{rule.applies_when}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[11px] text-muted-foreground">Doctor&apos;s feedback</span>
                      <blockquote className="border-l-2 border-border pl-2 text-[12px] italic">
                        “{rule.doctor_feedback}”
                      </blockquote>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 pl-[52px] text-[11px] text-muted-foreground">
                    <span>
                      Learned from{" "}
                      <Link
                        href={inboxHref({ caseId: sourceCase ?? undefined, cardId: rule.learned_from })}
                        className="rounded font-mono text-foreground tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        {rule.learned_from}
                      </Link>
                    </span>
                    <span>
                      Applied on{" "}
                      <span className={cn("font-mono tabular-nums", cardsApplied > 0 && "text-foreground")}>
                        {cardsApplied}
                      </span>{" "}
                      {cardsApplied === 1 ? "card" : "cards"}
                      {cardsApplied > 0 && (
                        <span className="ml-1">
                          (
                          {uses.slice(0, 3).map((u, j) => (
                            <span key={u.card.card_id}>
                              {j > 0 && ", "}
                              <Link
                                href={inboxHref({ caseId: u.card.case_id, cardId: u.card.card_id })}
                                className="rounded font-mono tabular-nums underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                              >
                                {u.card.card_id}
                              </Link>
                            </span>
                          ))}
                          {uses.length > 3 && `, +${uses.length - 3}`})
                        </span>
                      )}
                    </span>
                    <span className="ml-auto font-mono tabular-nums">{formatDateTime(rule.created_at)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function ActiveSwitch({ active, onToggle, label }: { active: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={`${label} active`}
      onClick={onToggle}
      className="group flex shrink-0 items-center gap-2 rounded-md px-1 py-0.5 text-[11px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      {active ? "Active" : "Off"}
      <span
        className={cn(
          "relative inline-flex h-4 w-7 items-center rounded-full border transition-colors duration-150 ease-out group-active:scale-[0.97]",
          active ? "border-primary bg-primary" : "border-border bg-muted",
        )}
      >
        <span
          className={cn(
            "absolute size-3 rounded-full bg-background transition-transform duration-150 ease-out",
            active ? "translate-x-[13px]" : "translate-x-[1px]",
          )}
        />
      </span>
    </button>
  );
}
