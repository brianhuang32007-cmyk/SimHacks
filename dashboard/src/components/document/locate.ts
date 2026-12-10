// Pure helpers for the document viewer and the page map: section bodies, quote positions and
// line numbers. Offsets are character offsets into the full document text.
import { splitSections } from "@/lib/data";
import type { ActionItem } from "@/lib/types";

// The section a doctor actually reads, in order of preference.
const SUMMARY_SECTIONS = ["IMPRESSION", "INTERPRETATION", "DIAGNOSIS", "ASSESSMENT"];

const HEADING = /^[A-Z][A-Z /&-]{2,}:/;

export interface DocSection {
  index: number;
  name: string;
  start: number;
  end: number;
  bodyStart: number; // first character after the "NAME:" heading
  bodyEnd: number; // trailing whitespace trimmed
  lines: number;
}

export interface QuoteSpan {
  itemId: string;
  start: number;
  end: number;
}

export interface LocatedItem {
  item: ActionItem;
  start: number;
  end: number;
  section: DocSection;
  line: number;
}

export function documentSections(text: string): DocSection[] {
  const out: DocSection[] = [];
  for (const s of splitSections(text)) {
    let bodyStart = s.start;
    if (s.name !== "HEADER") bodyStart += HEADING.exec(s.text)?.[0].length ?? 0;
    while (bodyStart < s.end && (text[bodyStart] === " " || text[bodyStart] === "\t")) bodyStart++;
    if (text[bodyStart] === "\r") bodyStart++;
    if (text[bodyStart] === "\n") bodyStart++;
    let bodyEnd = s.end;
    while (bodyEnd > bodyStart && /\s/.test(text[bodyEnd - 1])) bodyEnd--;
    if (s.name === "HEADER" && bodyEnd <= bodyStart) continue;
    out.push({
      index: out.length,
      name: s.name,
      start: s.start,
      end: s.end,
      bodyStart,
      bodyEnd,
      lines: text.slice(s.start, s.end).trimEnd().split("\n").length,
    });
  }
  return out;
}

export function summaryIndex(sections: DocSection[]): number {
  for (const name of SUMMARY_SECTIONS) {
    const i = sections.findIndex((s) => s.name === name);
    if (i !== -1) return i;
  }
  return -1;
}

export function sectionAt(sections: DocSection[], offset: number): DocSection {
  return sections.find((s) => offset >= s.start && offset < s.end) ?? sections[sections.length - 1];
}

export function lineAt(text: string, offset: number): number {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i++) if (text[i] === "\n") line++;
  return line;
}

export function sectionLabel(name: string): string {
  if (name === "HEADER") return "Header";
  return name.charAt(0) + name.slice(1).toLowerCase();
}

// Exact match, tolerant of whitespace differences (line breaks, double spaces).
function quotePattern(quote: string): RegExp | null {
  const tokens = quote.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;
  return new RegExp(tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "g");
}

export function locateQuotes(text: string, items: ActionItem[], sections: DocSection[]) {
  const raw: QuoteSpan[] = [];
  const located: LocatedItem[] = [];
  const missing: ActionItem[] = [];

  for (const item of items) {
    const re = quotePattern(item.quote);
    const hits = re && sections.length > 0 ? [...text.matchAll(re)] : [];
    if (hits.length === 0) {
      missing.push(item);
      continue;
    }
    for (const m of hits) {
      const start = m.index ?? 0;
      raw.push({ itemId: item.id, start, end: start + m[0].length });
    }
    const start = hits[0].index ?? 0;
    located.push({
      item,
      start,
      end: start + hits[0][0].length,
      section: sectionAt(sections, start),
      line: lineAt(text, start),
    });
  }

  // Highlights may not overlap; a later span keeps only the part after the earlier one.
  raw.sort((a, b) => a.start - b.start || b.end - a.end);
  const spans: QuoteSpan[] = [];
  let lastEnd = -1;
  for (const s of raw) {
    if (s.start >= lastEnd) spans.push(s);
    else if (s.end > lastEnd) spans.push({ ...s, start: lastEnd });
    else continue;
    lastEnd = s.end;
  }

  located.sort((a, b) => a.start - b.start);
  return { spans, located, missing };
}
