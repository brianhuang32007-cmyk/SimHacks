"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, X } from "lucide-react";
import { getDocument } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { ApprovalCard } from "@/lib/types";
import { cn } from "@/lib/utils";
import { caseOfCard, formatDate, inboxHref, usesOfRule } from "@/components/runs/run-utils";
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
        [r.rule, r.applies_when, r.doctor_feedback].some((s) => s.toLowerCase().includes(q)),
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
        <h1 className="text-[13px] font-medium">What it learned</h1>
        <span className="text-[12px] text-muted-foreground tabular-nums">
          {activeCount} of {rules.length} in use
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
            placeholder="Search lessons"
            aria-label="Search lessons"
            title="Shortcut: /"
            className="h-7 w-full rounded-md border border-border bg-card pr-8 pl-7 text-[12px] outline-none transition-colors duration-150 placeholder:text-muted-foreground hover:border-ring/40 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </div>
      </header>

      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-6">
        <p className="max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
          Each lesson comes from a change you made and the reason you gave. Frontpage uses it on every new report
          that fits. Turn one off and it stops right away.
        </p>

        {rules.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-14 text-center">
            <BookOpen className="size-4 text-muted-foreground" aria-hidden />
            <p className="text-[13px]">Nothing learned yet</p>
            <p className="max-w-md text-[12px] leading-relaxed text-muted-foreground">
              When you change a card and say why (for example &ldquo;She smokes. Bring the scan forward to 3-6
              months.&rdquo;), Frontpage remembers it and does it your way next time.
            </p>
            <Link
              href="/inbox"
              className="mt-1 rounded text-[12px] text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              Go to your reports
            </Link>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <p className="text-[13px]">No lessons match &ldquo;{query}&rdquo;</p>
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
                  <div className="flex items-start gap-4 px-5 pt-4">
                    <blockquote
                      className={cn(
                        "min-w-0 flex-1 border-l-2 border-primary/50 pl-3 text-[15px] leading-relaxed transition-colors duration-150",
                        !active && "border-border text-muted-foreground",
                      )}
                    >
                      “{rule.doctor_feedback}”
                    </blockquote>
                    <ActiveSwitch active={active} onToggle={() => toggle(rule.rule_id, active)} label={rule.rule} />
                  </div>

                  <p
                    className={cn(
                      "px-5 pt-3 pb-4 text-[13px] leading-relaxed",
                      active ? "text-foreground/90" : "text-muted-foreground",
                    )}
                  >
                    <span className="text-muted-foreground">Frontpage now: </span>
                    {rule.rule}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border px-5 py-2.5 text-[12px] text-muted-foreground">
                    {cardsApplied > 0 ? (
                      <Link
                        href={inboxHref({ caseId: uses[0].card.case_id, cardId: uses[0].card.card_id })}
                        className="rounded text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        Used on {cardsApplied} {cardsApplied === 1 ? "report" : "reports"}
                      </Link>
                    ) : (
                      <span>Not used yet</span>
                    )}
                    <Link
                      href={inboxHref({ caseId: sourceCase ?? undefined, cardId: rule.learned_from })}
                      className="rounded underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      {learnedFrom(cards, rule.learned_from)}
                    </Link>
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

/** "Learned from James Whitaker's report on Dec 2, 2026" */
function learnedFrom(cards: ApprovalCard[], cardId: string): string {
  const card = cards.find((c) => c.card_id === cardId);
  if (!card) return "Open the report it came from";
  const doc = getDocument(card.doc_id);
  const name = card.patient_label.split(",")[0].trim();
  return `Learned from ${name}'s report${doc ? ` on ${formatDate(doc.doc_date)}` : ""}`;
}

function ActiveSwitch({ active, onToggle, label }: { active: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={`Use this: ${label}`}
      title="Shortcut: a"
      onClick={onToggle}
      className="group flex shrink-0 items-center gap-2 rounded-md px-1 py-0.5 text-[12px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
    >
      Use this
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
