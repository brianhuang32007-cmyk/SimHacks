"use client";

// Owned by the document builder. Keep this props interface: the inbox detail pane uses it.
// The proof screen: the full report by section, every follow-up highlighted where it sits, and a
// page map that shows how far a follow-up found deep in the report is from the summary.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActionItem, ClinicalDocument } from "@/lib/types";
import {
  documentSections,
  lineAt,
  locateQuotes,
  summaryIndex as findSummary,
  type DocSection,
  type QuoteSpan,
} from "./locate";
import { PageMap } from "./page-map";
import { lowerFirst, plainDate, plainSection, plural } from "./plain";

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

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

// "CT ABDOMEN AND PELVIS" -> "CT abdomen and pelvis"; titles already in sentence case pass through.
function sentenceCase(title: string): string {
  if (title !== title.toUpperCase()) return title;
  return title
    .toLowerCase()
    .replace(/^\S+/, (w) => (w.length <= 3 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)));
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
  const itemsById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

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

  // Scroll only when the reader picks another follow-up in the same report. Opening a report (or a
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

  // [ and ] step through follow-ups. The hint lives in the inbox footer, not here.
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
  const header = sections.find((s) => s.name === "HEADER");
  const bodySections = sections.filter((s) => s.name !== "HEADER");

  // How far the farthest follow-up outside the summary sits from it, in lines, for the page map caption.
  const summaryLine = summary ? lineAt(text, summary.start) : null;
  const gaps =
    summary && summaryLine !== null
      ? located
          .filter((l) => !l.item.in_impression && l.section.index !== summary.index)
          .map((l) => Math.abs(summaryLine - l.line))
      : [];
  const gap = gaps.length ? Math.max(...gaps) : null;
  const caption =
    gap === null
      ? null
      : gaps.length === 1
        ? `The follow-up was ${plural(gap, "line")} away from the summary.`
        : `The follow-ups were up to ${plural(gap, "line")} away from the summary.`;

  return (
    <div ref={rootRef} className={cn("flex min-w-0 flex-col", className)}>
      <header className="space-y-1 border-b border-border px-5 pt-4 pb-3.5">
        <h2 className="text-[15px] leading-snug font-medium text-foreground">{sentenceCase(doc.title)}</h2>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {plainDate(doc.doc_date)}
          {doc.ordered_for && (
            <>
              <span aria-hidden className="mx-1.5">
                &middot;
              </span>
              Ordered for {lowerFirst(doc.ordered_for)}
            </>
          )}
        </p>
        {missing.length > 0 && (
          <div className="space-y-1.5 pt-2">
            {missing.map((item) => (
              <div
                key={item.id}
                role="status"
                className="flex items-start gap-2 rounded-md border border-urgent/25 bg-urgent/[0.06] px-2.5 py-1.5 text-xs leading-relaxed"
              >
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-urgent" aria-hidden />
                <p className="min-w-0 text-foreground">
                  Could not find the wording for &ldquo;{lowerFirst(item.action)}&rdquo; in this report. Please read
                  it in full.
                </p>
              </div>
            ))}
          </div>
        )}
      </header>

      {bodySections.length === 0 ? (
        <div className="m-5 rounded-lg border border-dashed border-border px-4 py-10 text-center text-xs text-muted-foreground">
          This report has no text to show.
        </div>
      ) : (
        <div className="flex gap-8 px-5 py-5">
          <article className="min-w-0 max-w-[74ch] flex-1 space-y-5">
            {header && (
              <details className="group text-xs text-muted-foreground">
                <summary className="w-fit cursor-pointer list-none rounded-sm text-[11px] outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <span aria-hidden className="mr-1.5 inline-block transition-transform duration-150 group-open:rotate-90">
                    &rsaquo;
                  </span>
                  Report header
                </summary>
                <div className="mt-1.5 break-words whitespace-pre-wrap leading-relaxed">
                  {text.slice(header.bodyStart, header.bodyEnd)}
                </div>
              </details>
            )}
            {bodySections.map((s) => (
              <SectionBlock key={s.index} section={s} isSummary={s.index === summaryIdx}>
                <SectionText text={text} section={s} spans={spans} itemsById={itemsById} active={active} onSelect={select} />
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
                action: l.item.action,
              }))}
              activeItemId={active}
              sectionInView={sectionInView}
              caption={caption}
              onJumpSection={scrollToSection}
              onJumpItem={jumpToItem}
            />
          )}
        </div>
      )}
    </div>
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
  return (
    <section
      data-section-index={section.index}
      className={cn("scroll-mt-4", isSummary && "-ml-3 border-l-2 border-primary/45 pl-[10px]")}
    >
      <h3 className={cn("mb-1.5 text-[11px] font-medium", isSummary ? "text-primary" : "text-muted-foreground")}>
        {plainSection(section.name)}
      </h3>
      <div className="text-[13px] leading-[1.7] break-words whitespace-pre-wrap text-foreground/90">{children}</div>
    </section>
  );
}

function SectionText({
  text,
  section,
  spans,
  itemsById,
  active,
  onSelect,
}: {
  text: string;
  section: DocSection;
  spans: QuoteSpan[];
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
    const tip = `Follow-up found here: ${item?.action ?? "follow-up"}`;
    parts.push(
      <mark
        key={`${span.itemId}-${start}`}
        data-item-id={span.itemId}
        role="button"
        tabIndex={0}
        title={tip}
        aria-label={buried ? `${tip} (not in the summary)` : tip}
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
          isActive && (buried ? "bg-buried/20 ring-1 ring-buried/80" : "bg-primary/25 ring-1 ring-primary/80"),
        )}
      >
        {text.slice(start, end)}
      </mark>,
    );
    cursor = end;
  }
  if (cursor < bodyEnd) parts.push(text.slice(cursor, bodyEnd));
  if (parts.length === 0) parts.push(<span key="empty" className="text-muted-foreground italic">Nothing written here</span>);
  return <>{parts}</>;
}
