import { useEffect, type RefObject } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Search, SearchX, X } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import type { ApprovalCard, Run, Urgency } from "@/lib/types";
import { Chip, DocTypeIcon, StatusDot, UrgencyGlyph } from "./glyphs";
import {
  STATUS_LABEL,
  URGENCY_LABEL,
  URGENCY_ORDER,
  caughtByAuditor,
  clockTime,
  isBuried,
  relativeTime,
  shortDueWindow,
  type ViewDef,
} from "./model";
import { getDocument } from "@/lib/data";

interface InboxListProps {
  view: ViewDef;
  caseLabel: string;
  cards: ApprovalCard[]; // already filtered and sorted
  totalInView: number; // before the search filter
  selectedId: string | null;
  onSelect: (cardId: string) => void;
  query: string;
  onQueryChange: (q: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  now: number | null;
  lastRun: Run | null;
  needsYouHref: string;
}

export function InboxList(props: InboxListProps) {
  const { view, cards, selectedId, onSelect, query, onQueryChange, searchRef, now } = props;

  useEffect(() => {
    if (selectedId) document.getElementById(`row-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const groups = URGENCY_ORDER.map((u) => ({ urgency: u, cards: cards.filter((c) => c.urgency === u) })).filter(
    (g) => g.cards.length > 0,
  );

  return (
    <section aria-label={view.label} className="@container flex h-full min-w-0 flex-col">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-border px-4">
        <h1 className="flex min-w-0 items-baseline gap-2 text-[13px] font-medium text-foreground">
          <span className="truncate">{view.label}</span>
          <span className="font-mono text-[12px] font-normal text-muted-foreground tabular-nums">{props.totalInView}</span>
        </h1>
        <span className="hidden truncate text-[12px] text-muted-foreground @[30rem]:inline">{props.caseLabel}</span>
        <div className="ml-auto flex h-7 w-44 items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 transition-colors duration-150 focus-within:border-ring focus-within:bg-background @[36rem]:w-56">
          <Search aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                if (query) onQueryChange("");
                else e.currentTarget.blur();
              }
              if (e.key === "Enter" || e.key === "ArrowDown") e.currentTarget.blur();
            }}
            placeholder="Filter patients and summaries"
            aria-label="Filter cards"
            className="h-full min-w-0 flex-1 bg-transparent text-[12px] text-foreground outline-none placeholder:text-muted-foreground/70"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Clear filter"
              className="rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" />
            </button>
          ) : (
            <Kbd className="h-4 min-w-4 font-mono text-[10px]">/</Kbd>
          )}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" role="listbox" aria-label={`${view.label} cards`}>
        {cards.length === 0 ? (
          query ? (
            <NoMatches query={query} onClear={() => onQueryChange("")} />
          ) : (
            <EmptyView view={view} caseLabel={props.caseLabel} lastRun={props.lastRun} needsYouHref={props.needsYouHref} />
          )
        ) : (
          groups.map((g) => (
            <div key={g.urgency} role="group" aria-label={URGENCY_LABEL[g.urgency]}>
              <GroupHeader urgency={g.urgency} count={g.cards.length} />
              {g.cards.map((c) => (
                <Row key={c.card_id} card={c} selected={c.card_id === selectedId} onSelect={onSelect} now={now} />
              ))}
            </div>
          ))
        )}
      </div>

      <footer className="hidden h-8 shrink-0 items-center gap-3 border-t border-border px-4 text-[11px] text-muted-foreground @[28rem]:flex">
        <Hint keys={["j", "k"]} label="move" />
        <Hint keys={["↵"]} label="open" />
        <Hint keys={["a"]} label="approve" />
        <Hint keys={["e"]} label="edit" />
        <Hint keys={["r"]} label="reject" />
        <span className="ml-auto">
          <Hint keys={["⌘", "K"]} label="commands" />
        </span>
      </footer>
    </section>
  );
}

function Hint({ keys, label }: { keys: string[]; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((k) => (
        <Kbd key={k} className="h-4 min-w-4 font-mono text-[10px]">
          {k}
        </Kbd>
      ))}
      <span>{label}</span>
    </span>
  );
}

function GroupHeader({ urgency, count }: { urgency: Urgency; count: number }) {
  return (
    <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b border-border/60 bg-background px-4 text-[12px]">
      <UrgencyGlyph urgency={urgency} />
      <span className="font-medium text-foreground">{URGENCY_LABEL[urgency]}</span>
      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{count}</span>
    </div>
  );
}

function Row({
  card,
  selected,
  onSelect,
  now,
}: {
  card: ApprovalCard;
  selected: boolean;
  onSelect: (id: string) => void;
  now: number | null;
}) {
  const buried = isBuried(card);
  const auditor = caughtByAuditor(card);
  const rule = card.rules_applied[0]?.rule_id;
  const doc = getDocument(card.doc_id);
  const decided = card.status !== "waiting";

  return (
    <button
      id={`row-${card.card_id}`}
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onSelect(card.card_id)}
      className={cn(
        "relative flex h-9 w-full items-center gap-2.5 px-4 text-left text-[13px] outline-none",
        "transition-colors duration-100 ease-out hover:bg-accent/50 focus-visible:bg-accent/60 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent",
        selected && "bg-accent hover:bg-accent",
      )}
    >
      {selected && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-primary" />}
      <UrgencyGlyph urgency={card.urgency} />
      <span
        className={cn(
          "w-28 shrink-0 truncate font-medium @[40rem]:w-40",
          decided && card.status !== "needs_review" ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {card.patient_label}
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{card.summary}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        {decided && (
          <span className="hidden items-center gap-1.5 text-[11px] text-muted-foreground @[44rem]:inline-flex">
            <StatusDot status={card.status} />
            {STATUS_LABEL[card.status]}
          </span>
        )}
        {buried && <Chip tone="buried">Buried</Chip>}
        {auditor && (
          <Chip tone="muted" className="hidden @[52rem]:inline-flex">
            Caught by auditor
          </Chip>
        )}
        {rule && (
          <Chip tone="rule" className="hidden @[46rem]:inline-flex">
            {rule}
          </Chip>
        )}
        {doc && <DocTypeIcon type={doc.doc_type} className="ml-0.5" />}
      </span>
      <span className="hidden w-[104px] shrink-0 text-right font-mono text-[11.5px] text-muted-foreground tabular-nums @[34rem]:block">
        {shortDueWindow(card)}
      </span>
      <span className="w-9 shrink-0 text-right font-mono text-[11.5px] text-muted-foreground/80 tabular-nums" title={card.created_at}>
        {relativeTime(card.created_at, now)}
      </span>
    </button>
  );
}

function NoMatches({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <SearchX aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.5} />
      <p className="text-[13px] text-muted-foreground">
        No cards match <span className="text-foreground">“{query}”</span> in this view.
      </p>
      <button
        type="button"
        onClick={onClear}
        className="rounded-md border border-border px-2.5 py-1 text-[12px] text-foreground transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:translate-y-px"
      >
        Clear filter
      </button>
    </div>
  );
}

function EmptyView({
  view,
  caseLabel,
  lastRun,
  needsYouHref,
}: {
  view: ViewDef;
  caseLabel: string;
  lastRun: Run | null;
  needsYouHref: string;
}) {
  const queue = view.key === "needs" || view.key === "urgent" || view.key === "review";
  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <CircleCheck aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.5} />
      <p className="mt-3 max-w-sm text-[14px] text-foreground">
        {queue
          ? "Nothing needs you. The agent will add cards as it reads new documents."
          : `No cards in ${view.label} for ${caseLabel}.`}
      </p>
      {!queue && (
        <Link
          href={needsYouHref}
          className="mt-2 inline-flex items-center gap-1 rounded-sm text-[12px] text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Back to Needs you <ArrowRight className="size-3" />
        </Link>
      )}
      {lastRun && <LastRunSummary run={lastRun} />}
    </div>
  );
}

function LastRunSummary({ run }: { run: Run }) {
  const when = run.finished_at ?? run.started_at;
  const stats: [string, number][] = [
    ["documents read", run.docs_total],
    ["cards", run.cards],
    ["caught by auditor", run.caught_by_auditor],
    ["already ordered", run.already_done],
  ];
  return (
    <Link
      href={`/runs/${run.run_id}`}
      className="mt-8 w-full max-w-sm rounded-lg border border-border px-4 py-3 text-left transition-colors duration-150 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>Last run</span>
        <span className="font-mono">{run.run_id}</span>
        <span className="ml-auto font-mono tabular-nums">
          {run.status === "running" ? "running" : `${run.status} ${clockTime(when)}`}
        </span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
        {stats.map(([label, n]) => (
          <li key={label} className="flex items-baseline gap-1.5 text-[12px]">
            <span className="font-mono text-foreground tabular-nums">{n}</span>
            <span className="text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}
