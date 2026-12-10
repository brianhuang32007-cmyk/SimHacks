import { useEffect, type RefObject } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck, Search, SearchX, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ApprovalCard, LabelColor, Run, Urgency } from "@/lib/types";
import { StatusDot, UrgencyGlyph } from "./glyphs";
import { LabelDot, RowLabelChips } from "./label-menu";
import { STATUS_LABEL, URGENCY_LABEL, URGENCY_ORDER, isBuried, timeAgo, type ViewDef } from "./model";

const BURIED_HINT = "Found deep in the report, not in its summary";

interface InboxListProps {
  title: string; // the view name, or the label name when filtering by label
  labelColor?: LabelColor;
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
  const { title, view, cards, selectedId, onSelect, query, onQueryChange, searchRef, now } = props;

  useEffect(() => {
    if (selectedId) document.getElementById(`row-${selectedId}`)?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  const groups = URGENCY_ORDER.map((u) => ({ urgency: u, cards: cards.filter((c) => c.urgency === u) })).filter(
    (g) => g.cards.length > 0,
  );

  return (
    <section aria-label={title} className="@container flex h-full min-w-0 flex-1 flex-col">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b border-border px-4">
        <h1 className="flex min-w-0 items-center gap-2 text-[13.5px] font-medium text-foreground">
          {props.labelColor && <LabelDot color={props.labelColor} />}
          <span className="truncate">{title}</span>
          <span className="text-[12px] font-normal text-muted-foreground tabular-nums">{props.totalInView}</span>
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
            placeholder="Find a patient"
            title="Find a patient ( / )"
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
          ) : null}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" role="listbox" aria-label={title}>
        {cards.length === 0 ? (
          query ? (
            <NoMatches query={query} onClear={() => onQueryChange("")} />
          ) : (
            <EmptyView
              title={title}
              queue={!props.labelColor && (view.key === "needs" || view.key === "urgent" || view.key === "review")}
              caseLabel={props.caseLabel}
              lastRun={props.lastRun}
              needsYouHref={props.needsYouHref}
              now={now}
            />
          )
        ) : (
          groups.map((g) => (
            <div key={g.urgency} role="group" aria-label={URGENCY_LABEL[g.urgency]}>
              <GroupHeader urgency={g.urgency} count={g.cards.length} />
              {g.cards.map((c) => (
                <Row key={c.card_id} card={c} selected={c.card_id === selectedId} onSelect={onSelect} />
              ))}
            </div>
          ))
        )}
      </div>

      <footer className="hidden h-8 shrink-0 items-center border-t border-border px-4 text-[11.5px] text-muted-foreground/70 @[28rem]:flex">
        j k to move · a approve · l label · ⌘K
      </footer>
    </section>
  );
}

function GroupHeader({ urgency, count }: { urgency: Urgency; count: number }) {
  return (
    <div className="sticky top-0 z-10 flex h-8 items-center gap-2 border-b border-border/60 bg-background px-4 text-[12px]">
      <UrgencyGlyph urgency={urgency} />
      <span className="font-medium text-foreground">{URGENCY_LABEL[urgency]}</span>
      <span className="text-[11.5px] text-muted-foreground tabular-nums">{count}</span>
    </div>
  );
}

function Row({
  card,
  selected,
  onSelect,
}: {
  card: ApprovalCard;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const buried = isBuried(card);
  const decided = card.status !== "waiting" && card.status !== "needs_review";

  return (
    <button
      id={`row-${card.card_id}`}
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onSelect(card.card_id)}
      className={cn(
        "relative flex h-10 w-full items-center gap-2.5 px-4 text-left text-[13px] outline-none",
        "transition-colors duration-100 ease-out hover:bg-accent/50 focus-visible:bg-accent/60 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset active:bg-accent",
        selected && "bg-accent hover:bg-accent",
      )}
    >
      {selected && <span aria-hidden className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-primary" />}
      <UrgencyGlyph urgency={card.urgency} />
      <span
        className={cn(
          "w-36 shrink-0 truncate font-medium @[40rem]:w-44",
          decided ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {card.patient_label}
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">{rowSummary(card)}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        {decided && (
          <span className="hidden items-center gap-1.5 text-[11.5px] text-muted-foreground @[40rem]:inline-flex">
            <StatusDot status={card.status} />
            {STATUS_LABEL[card.status]}
          </span>
        )}
        {buried && (
          <span title={BURIED_HINT} className="flex size-4 items-center justify-center">
            <span aria-hidden className="h-3 w-1.5 rounded-full bg-buried/80" />
            <span className="sr-only">{BURIED_HINT}</span>
          </span>
        )}
        <RowLabelChips ids={card.labels} />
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
  title,
  queue,
  caseLabel,
  lastRun,
  needsYouHref,
  now,
}: {
  title: string;
  queue: boolean;
  caseLabel: string;
  lastRun: Run | null;
  needsYouHref: string;
  now: number | null;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-20 text-center">
      <CircleCheck aria-hidden className="size-5 text-muted-foreground" strokeWidth={1.5} />
      <p className="mt-3 max-w-sm text-[14px] text-foreground">
        {queue
          ? "You're all caught up. New cards appear here as Frontpage reads new reports."
          : `Nothing in ${title} for ${caseLabel}.`}
      </p>
      {!queue && (
        <Link
          href={needsYouHref}
          className="mt-2 inline-flex items-center gap-1 rounded-sm text-[12px] text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Back to To review <ArrowRight className="size-3" />
        </Link>
      )}
      {lastRun && <LastRunSummary run={lastRun} now={now} />}
    </div>
  );
}

function LastRunSummary({ run, now }: { run: Run; now: number | null }) {
  const when = run.finished_at ?? run.started_at;
  const stats: [string, number][] = [
    ["reports read", run.docs_total],
    ["cards", run.cards],
    ["found by the second check", run.caught_by_auditor],
    ["already scheduled", run.already_done],
  ];
  return (
    <Link
      href={`/runs/${run.run_id}`}
      className="mt-8 w-full max-w-sm rounded-lg border border-border px-4 py-3 text-left transition-colors duration-150 hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>Last run</span>
        <span className="ml-auto tabular-nums">{run.status === "running" ? "Reading now" : timeAgo(when, now)}</span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
        {stats.map(([label, n]) => (
          <li key={label} className="flex items-baseline gap-1.5 text-[12px]">
            <span className="text-foreground tabular-nums">{n}</span>
            <span className="text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </Link>
  );
}

// The patient column already names the patient, so the row starts the summary at the finding:
// "Linh Pham's CT for flank pain found ..." becomes "CT for flank pain found ...".
function rowSummary(card: ApprovalCard): string {
  const name = card.patient_label.split(",")[0].trim();
  let text = card.summary;
  for (const prefix of [`${name}'s `, `${name}’s `, `${name} `]) {
    if (text.startsWith(prefix)) {
      text = text.slice(prefix.length);
      break;
    }
  }
  return text.charAt(0).toUpperCase() + text.slice(1);
}
