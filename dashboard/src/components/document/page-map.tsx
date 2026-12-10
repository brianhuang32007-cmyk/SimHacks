"use client";

// A slim outline of the whole document: one bar per section, sized by length, with the summary the
// doctor reads and every buried follow-up marked at its true position.
import { useEffect, useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { sectionLabel, type DocSection } from "./locate";

export interface PageMapMarker {
  itemId: string;
  offset: number;
  buried: boolean;
}

interface PageMapProps {
  sections: DocSection[];
  summaryIndex: number;
  markers: PageMapMarker[];
  activeItemId: string | null;
  sectionInView: number;
  totalLines: number;
  onJumpSection: (index: number) => void;
  onJumpItem: (itemId: string) => void;
  className?: string;
}

const BAR_X = 6;
const BAR_W = 10;
const GAP = 3;
const MIN_H = 4;
const LABEL_X = BAR_X + BAR_W + 16;
const LABEL_GAP = 18;
const EDGE = 7;

interface Label {
  key: string;
  kind: "summary" | "buried";
  anchor: number;
  y: number;
  itemId?: string;
  sectionIndex: number;
}

// Push labels apart so none overlap, keeping each as close to its anchor as possible.
function spread(labels: Label[], height: number): Label[] {
  const out = [...labels].sort((a, b) => a.anchor - b.anchor).map((l) => ({ ...l, y: l.anchor }));
  for (let i = 0; i < out.length; i++) {
    const min = i === 0 ? EDGE : out[i - 1].y + LABEL_GAP;
    out[i].y = Math.max(out[i].y, min);
  }
  for (let i = out.length - 1; i >= 0; i--) {
    const max = i === out.length - 1 ? height - EDGE : out[i + 1].y - LABEL_GAP;
    out[i].y = Math.min(out[i].y, max);
  }
  return out;
}

export function PageMap({
  sections,
  summaryIndex,
  markers,
  activeItemId,
  sectionInView,
  totalLines,
  onJumpSection,
  onJumpItem,
  className,
}: PageMapProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(360);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setHeight(Math.round(entry.contentRect.height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = sections.length;
  const total = Math.max(
    1,
    sections.reduce((sum, s) => sum + (s.end - s.start), 0),
  );
  const flexible = Math.max(0, height - GAP * (n - 1) - MIN_H * n);
  const segs: { section: DocSection; top: number; h: number }[] = [];
  for (let i = 0, top = 0; i < n; i++) {
    const h = MIN_H + ((sections[i].end - sections[i].start) / total) * flexible;
    segs.push({ section: sections[i], top, h });
    top += h + GAP;
  }

  const yOf = (offset: number) => {
    const seg = segs.find((g) => offset >= g.section.start && offset < g.section.end) ?? segs[segs.length - 1];
    if (!seg) return 0;
    const span = Math.max(1, seg.section.end - seg.section.start);
    return seg.top + ((offset - seg.section.start) / span) * seg.h;
  };

  const buriedSections = new Set(
    markers
      .filter((m) => m.buried)
      .map((m) => segs.find((g) => m.offset >= g.section.start && m.offset < g.section.end)?.section.index),
  );

  const rawLabels: Label[] = [];
  const summarySeg = summaryIndex >= 0 ? segs[summaryIndex] : undefined;
  if (summarySeg) {
    rawLabels.push({
      key: "summary",
      kind: "summary",
      anchor: summarySeg.top + summarySeg.h / 2,
      y: 0,
      sectionIndex: summaryIndex,
    });
  }
  for (const m of markers) {
    if (!m.buried) continue;
    rawLabels.push({
      key: `buried-${m.itemId}`,
      kind: "buried",
      anchor: yOf(m.offset),
      y: 0,
      itemId: m.itemId,
      sectionIndex: -1,
    });
  }
  const labels = spread(rawLabels, height);

  return (
    <div className={cn("flex w-[168px] flex-col gap-2.5", className)}>
      <div className="flex items-baseline justify-between pl-1.5 text-[11px] text-muted-foreground">
        <span>Page map</span>
        <span className="font-mono tabular-nums">{totalLines} lines</span>
      </div>

      <div ref={boxRef} className="relative h-[min(440px,calc(100dvh-260px))] min-h-[200px]">
        {segs.map(({ section, top, h }) => {
          const isSummary = section.index === summaryIndex;
          const hasBuried = buriedSections.has(section.index);
          const inView = section.index === sectionInView;
          return (
            <Tooltip key={section.index}>
              <TooltipTrigger
                aria-label={`Go to ${sectionLabel(section.name)}`}
                onClick={() => onJumpSection(section.index)}
                style={{ top, height: h, left: BAR_X, width: BAR_W }}
                className={cn(
                  "absolute rounded-[3px] transition-[background-color] duration-150 ease-out outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSummary
                    ? "bg-primary/60 hover:bg-primary/80"
                    : hasBuried
                      ? "bg-buried/30 hover:bg-buried/45"
                      : inView
                        ? "bg-foreground/20 hover:bg-foreground/25"
                        : "bg-foreground/[0.08] hover:bg-foreground/20",
                )}
              />
              <TooltipContent side="left" sideOffset={8}>
                <span>{sectionLabel(section.name)}</span>
                <span className="font-mono tabular-nums opacity-60">
                  {section.lines} {section.lines === 1 ? "line" : "lines"}
                </span>
              </TooltipContent>
            </Tooltip>
          );
        })}

        {sectionInView >= 0 && segs[sectionInView] && (
          <span
            aria-hidden
            className="absolute left-0 w-[2px] rounded-full bg-muted-foreground/70 transition-[top,height] duration-200 ease-out"
            style={{ top: segs[sectionInView].top, height: segs[sectionInView].h }}
          />
        )}

        {markers.map((m) => {
          const y = yOf(m.offset);
          const active = m.itemId === activeItemId;
          return (
            <button
              key={`${m.itemId}-${m.offset}`}
              type="button"
              aria-label={`Go to ${m.itemId}${m.buried ? ", buried follow-up" : ""}`}
              onClick={() => onJumpItem(m.itemId)}
              style={{ top: y - 5, left: BAR_X - 3, width: BAR_W + 6 }}
              className="group absolute z-10 flex h-2.5 items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className={cn(
                  "w-full rounded-full transition-[height,box-shadow] duration-150 ease-out",
                  m.buried ? "bg-buried" : "bg-primary",
                  active
                    ? "h-[3px] shadow-[0_0_0_2px_var(--background)]"
                    : "h-[2px] group-hover:h-[3px]",
                )}
              />
            </button>
          );
        })}

        <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width="100%" height={height}>
          {labels.map((l) => {
            const x0 = BAR_X + BAR_W + 3;
            const x1 = BAR_X + BAR_W + 8;
            return (
              <path
                key={l.key}
                d={`M ${x0} ${l.anchor} H ${x1} L ${LABEL_X - 4} ${l.y}`}
                fill="none"
                strokeWidth={1}
                className={l.kind === "summary" ? "stroke-primary/60" : "stroke-buried/70"}
              />
            );
          })}
        </svg>

        {labels.map((l) => (
          <button
            key={l.key}
            type="button"
            onClick={() => (l.itemId ? onJumpItem(l.itemId) : onJumpSection(l.sectionIndex))}
            style={{ top: l.y, left: LABEL_X }}
            className={cn(
              "absolute -translate-y-1/2 rounded-sm px-1 py-0.5 text-[11px] leading-none whitespace-nowrap outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring",
              l.kind === "summary" ? "text-primary" : "text-buried",
              l.itemId && l.itemId === activeItemId && "font-medium",
            )}
          >
            {l.kind === "summary" ? (
              "What the doctor reads"
            ) : (
              <>
                Buried here <span className="font-mono opacity-70">{l.itemId}</span>
              </>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
