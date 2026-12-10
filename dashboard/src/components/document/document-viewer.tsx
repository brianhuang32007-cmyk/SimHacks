"use client";

// Owned by the document builder. Keep this props interface: the inbox detail pane uses it.
// The proof screen: the full document by section, every follow-up highlighted where it sits, and a
// page map that shows how far a buried follow-up is from the summary the doctor reads.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import type { ActionItem, ClinicalDocument, DocType } from "@/lib/types";
import {
  documentSections,
  lineAt,
  locateQuotes,
  sectionLabel,
  summaryIndex as findSummary,
  type DocSection,
  type LocatedItem,
  type QuoteSpan,
} from "./locate";
import { PageMap } from "./page-map";

export interface DocumentViewerProps {
  doc: ClinicalDocument;
  items: ActionItem[];
  activeItemId?: string | null;
  onSelectItem?: (itemId: string) => void;
  /** Show the page map beside the text (default true). */
  showPageMap?: boolean;
  /** Listen for [ and ] to step through follow-ups (default true). */
  keyboard?: boolean;
  className?: string;
}

const DOC_TYPE_LABEL: Record<DocType, string> = {
  imaging: "Imaging",
  lab: "Lab",
  pathology: "Pathology",
  discharge: "Discharge summary",
  specialist_letter: "Specialist letter",
  ed_note: "ED note",
};

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

export function DocumentViewer({
  doc,
  items,
  activeItemId,
  onSelectItem,
  showPageMap = true,
  keyboard = true,
  className,
}: DocumentViewerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [localActive, setLocalActive] = useState<string | null>(null);
  const [sectionInView, setSectionInView] = useState(-1);
  const active = activeItemId !== undefined ? activeItemId : localActive;

  const text = doc.text;
  const sections = useMemo(() => documentSections(text), [text]);
  const summaryIdx = useMemo(() => findSummary(sections), [sections]);
  const { spans, located, missing } = useMemo(
    () => locateQuotes(text, items, sections),
    [text, items, sections],
  );
  const order = useMemo(() => located.map((l) => l.item.id), [located]);
  const totalLines = useMemo(() => (text.trimEnd() ? text.trimEnd().split("\n").length : 0), [text]);
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const firstSpan = useMemo(() => {
    const seen = new Set<string>();
    const first = new Set<QuoteSpan>();
    for (const s of spans) {
      if (seen.has(s.itemId)) continue;
      seen.add(s.itemId);
      first.add(s);
    }
    return first;
  }, [spans]);

  const scrollToItem = useCallback((id: string) => {
    const el = rootRef.current?.querySelector(`[data-item-id="${CSS.escape(id)}"]`);
    el?.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
  }, []);

  const scrollToSection = useCallback((index: number) => {
    const el = rootRef.current?.querySelector(`[data-section-index="${index}"]`);
    el?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }, []);

  const select = useCallback(
    (id: string) => {
      setLocalActive(id);
      onSelectItem?.(id);
    },
    [onSelectItem],
  );

  const jumpToItem = useCallback(
    (id: string) => {
      select(id);
      scrollToItem(id);
    },
    [select, scrollToItem],
  );

  // Scroll only when the reader picks another follow-up in the same document. Opening a document (or a
  // new card) must not scroll the surrounding pane, or the card's summary would be pushed out of view.
  const lastScroll = useRef<{ docId: string; active: string | null } | null>(null);
  useEffect(() => {
    const prev = lastScroll.current;
    lastScroll.current = { docId: doc.doc_id, active: active ?? null };
    if (!prev || prev.docId !== doc.doc_id) return;
    if (active && active !== prev.active) scrollToItem(active);
  }, [active, doc.doc_id, scrollToItem]);

  // Which section is at the top of the reading area, for the page map's "you are here" mark.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>("[data-section-index]");
    const visible = new Set<number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.sectionIndex);
          if (e.isIntersecting) visible.add(i);
          else visible.delete(i);
        }
        setSectionInView(visible.size ? Math.min(...visible) : -1);
      },
      { rootMargin: "0px 0px -55% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  useEffect(() => {
    if (!keyboard || order.length === 0) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "[" && e.key !== "]") return;
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      e.preventDefault();
      const i = active ? order.indexOf(active) : -1;
      const next = e.key === "]" ? (i + 1) % order.length : i <= 0 ? order.length - 1 : i - 1;
      jumpToItem(order[next]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, order, active, jumpToItem]);

  const summary = summaryIdx >= 0 ? sections[summaryIdx] : null;
  const buried = located.filter((l) => !l.item.in_impression);

  return (
    <div ref={rootRef} className={cn("flex min-w-0 flex-col", className)}>
      <header className="space-y-3 border-b border-border px-5 pt-4 pb-3.5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h2 className="text-[15px] leading-snug font-medium text-foreground">{doc.title}</h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="rounded-[4px] border border-border px-1.5 py-px text-[11px]">
                {DOC_TYPE_LABEL[doc.doc_type] ?? doc.doc_type}
              </span>
              <span className="font-mono text-[11px] tabular-nums">{doc.doc_date}</span>
              <span aria-hidden className="text-border">
                /
              </span>
              <span className="font-mono text-[11px]">{doc.doc_id}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Ordered for: <span className="text-foreground/80">{doc.ordered_for}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5 text-[11px] text-muted-foreground">
            <span>
              <span className="font-mono text-foreground tabular-nums">{items.length}</span>{" "}
              {items.length === 1 ? "follow-up" : "follow-ups"}
              {buried.length > 0 && (
                <>
                  {", "}
                  <span className="font-mono text-buried tabular-nums">{buried.length}</span> buried
                </>
              )}
            </span>
            {keyboard && order.length > 0 && (
              <span className="hidden items-center gap-1 sm:flex">
                <Kbd>[</Kbd>
                <Kbd>]</Kbd>
                <span className="ml-0.5">step through</span>
              </span>
            )}
          </div>
        </div>

        {(buried.length > 0 || missing.length > 0) && (
          <div className="space-y-1.5">
            {buried.map((l) => (
              <BuriedRow
                key={l.item.id}
                located={l}
                summary={summary}
                summaryLine={summary ? lineAt(text, summary.start) : null}
                active={l.item.id === active}
                onClick={() => jumpToItem(l.item.id)}
              />
            ))}
            {missing.map((item) => (
              <div
                key={item.id}
                role="status"
                className="flex items-start gap-2 rounded-md border border-urgent/25 bg-urgent/[0.06] px-2.5 py-1.5 text-xs"
              >
                <TriangleAlert className="mt-px size-3.5 shrink-0 text-urgent" aria-hidden />
                <div className="min-w-0">
                  <p className="text-foreground">
                    Quote not found in document{" "}
                    <span className="font-mono text-[11px] text-muted-foreground">{item.id}</span>
                  </p>
                  <p className="truncate text-muted-foreground" title={item.quote}>
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </header>

      {sections.length === 0 ? (
        <div className="m-5 rounded-lg border border-dashed border-border px-4 py-10 text-center text-xs text-muted-foreground">
          This document has no text to show.
        </div>
      ) : (
        <div className="flex gap-8 px-5 py-5">
          <article className="min-w-0 max-w-[74ch] flex-1 space-y-5">
            {sections.map((s) => (
              <SectionBlock key={s.index} section={s} isSummary={s.index === summaryIdx}>
                <SectionText
                  text={text}
                  section={s}
                  spans={spans}
                  firstSpan={firstSpan}
                  itemsById={itemsById}
                  active={active}
                  onSelect={select}
                />
              </SectionBlock>
            ))}
          </article>
          {showPageMap && (
            <PageMap
              className="sticky top-4 hidden shrink-0 self-start md:flex"
              sections={sections}
              summaryIndex={summaryIdx}
              markers={located.map((l) => ({
                itemId: l.item.id,
                offset: l.start,
                buried: !l.item.in_impression,
              }))}
              activeItemId={active}
              sectionInView={sectionInView}
              totalLines={totalLines}
              onJumpSection={scrollToSection}
              onJumpItem={jumpToItem}
            />
          )}
        </div>
      )}
    </div>
  );
}

function BuriedRow({
  located,
  summary,
  summaryLine,
  active,
  onClick,
}: {
  located: LocatedItem;
  summary: DocSection | null;
  summaryLine: number | null;
  active: boolean;
  onClick: () => void;
}) {
  const { item, section, line } = located;
  let where: ReactNode = <>no summary section in this document</>;
  if (summary && summaryLine !== null && section.index !== summary.index) {
    const gap = Math.abs(summaryLine - line);
    where = (
      <>
        <span className="font-mono tabular-nums">{gap}</span> {gap === 1 ? "line" : "lines"}{" "}
        {line < summaryLine ? "above" : "below"} the {sectionLabel(summary.name).toLowerCase()}
      </>
    );
  } else if (summary && section.index === summary.index) {
    where = <>inside the {sectionLabel(summary.name).toLowerCase()}</>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left text-xs outline-none",
        "transition-[background-color,border-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:bg-buried/15",
        active ? "border-buried/45 bg-buried/10" : "border-buried/20 bg-buried/[0.05] hover:bg-buried/10",
      )}
    >
      <span className="font-mono text-[11px] text-buried">{item.id}</span>
      <span className="min-w-0 truncate text-foreground">{item.action}</span>
      <span className="ml-auto shrink-0 text-muted-foreground">
        <span className="text-buried">Buried</span> in {sectionLabel(section.name)}, {where}
      </span>
    </button>
  );
}

function SectionBlock({
  section,
  isSummary,
  children,
}: {
  section: DocSection;
  isSummary: boolean;
  children: ReactNode;
}) {
  const isHeader = section.name === "HEADER";
  return (
    <section
      data-section-index={section.index}
      className={cn("scroll-mt-4", isSummary && "-ml-3 border-l-2 border-primary/45 pl-[10px]")}
    >
      {!isHeader && (
        <h3 className="mb-1.5 flex items-baseline gap-2 text-[11px] font-medium text-muted-foreground">
          {sectionLabel(section.name)}
          {isSummary && <span className="font-normal text-primary">What the doctor reads</span>}
        </h3>
      )}
      <div
        className={cn(
          "break-words whitespace-pre-wrap",
          isHeader ? "text-xs leading-relaxed text-muted-foreground" : "text-[13px] leading-[1.65] text-foreground/90",
        )}
      >
        {children}
      </div>
    </section>
  );
}

function SectionText({
  text,
  section,
  spans,
  firstSpan,
  itemsById,
  active,
  onSelect,
}: {
  text: string;
  section: DocSection;
  spans: QuoteSpan[];
  firstSpan: Set<QuoteSpan>;
  itemsById: Map<string, ActionItem>;
  active: string | null;
  onSelect: (id: string) => void;
}) {
  const { bodyStart, bodyEnd } = section;
  const parts: ReactNode[] = [];
  let cursor = bodyStart;

  for (const span of spans) {
    const start = Math.max(span.start, bodyStart);
    const end = Math.min(span.end, bodyEnd);
    if (end <= start) continue;
    if (start > cursor) parts.push(text.slice(cursor, start));
    const item = itemsById.get(span.itemId);
    const buried = item ? !item.in_impression : false;
    const isActive = span.itemId === active;
    const label = `${span.itemId}: ${item?.action ?? "follow-up"}${buried ? ", buried, not in the summary" : ""}`;
    parts.push(
      <mark
        key={`${span.itemId}-${start}`}
        data-item-id={span.itemId}
        role="button"
        tabIndex={0}
        aria-label={label}
        aria-current={isActive || undefined}
        onClick={() => onSelect(span.itemId)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(span.itemId);
          }
        }}
        className={cn(
          "-mx-0.5 cursor-pointer scroll-my-24 rounded-[3px] px-0.5 text-foreground [box-decoration-break:clone] outline-none",
          "transition-[background-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring",
          buried
            ? "bg-buried/[0.12] underline decoration-buried decoration-[1.5px] underline-offset-[3px] hover:bg-buried/20"
            : "bg-primary/[0.13] hover:bg-primary/20",
          isActive && (buried ? "bg-buried/20 ring-1 ring-buried/70" : "bg-primary/25 ring-1 ring-primary/70"),
        )}
      >
        {text.slice(start, end)}
      </mark>,
    );
    if (firstSpan.has(span)) {
      parts.push(
        <sup
          key={`${span.itemId}-${start}-id`}
          className={cn("ml-1 font-mono text-[10px] font-medium", buried ? "text-buried" : "text-primary")}
        >
          {span.itemId}
        </sup>,
      );
    }
    cursor = end;
  }
  if (cursor < bodyEnd) parts.push(text.slice(cursor, bodyEnd));
  if (parts.length === 0) parts.push(<span key="empty" className="text-muted-foreground italic">Empty section</span>);
  return <>{parts}</>;
}
