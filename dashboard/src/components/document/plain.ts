// Plain-language helpers shared by the report viewer and "How it was checked": doctor-friendly dates
// and section names, and a cleaner for check details that strips internal ids and system words.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-08" (or an ISO timestamp) -> "Dec 8, 2026". Uses the calendar date, so no time zone shift. */
export function plainDate(iso: string | null | undefined): string {
  const m = iso ? /^(\d{4})-(\d{2})-(\d{2})/.exec(iso) : null;
  if (!m) return iso ?? "";
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

/** "FINDINGS" -> "Findings", "IMPRESSION" -> "Summary (Impression)". */
export function plainSection(name: string): string {
  if (name === "HEADER") return "Report header";
  if (name === "IMPRESSION") return "Summary (Impression)";
  return name.charAt(0) + name.slice(1).toLowerCase();
}

/** Lowercase the first letter unless the word looks like an acronym ("CT", "ED"). */
export function lowerFirst(s: string): string {
  if (!s) return s;
  if (s.length > 1 && s[1] === s[1].toUpperCase() && /[A-Z]/.test(s[1])) return s;
  return s.charAt(0).toLowerCase() + s.slice(1);
}

// Only report section names get sentence case; other capitals (BI-RADS, PTH) stay as written.
const SECTION_WORDS =
  /\b(FINDINGS|CLINICAL HISTORY|HISTORY|TECHNIQUE|COMPARISON|INTERPRETATION|DIAGNOSIS|ASSESSMENT|PLAN|RECOMMENDATIONS?|RESULTS?|COMMENTS?|MICROSCOPIC|GROSS)\b/g;

/** Rewrite a raw check detail for a doctor: dates, ids and agent names out. */
export function plainDetail(raw: string): string {
  return raw
    .replace(/\b\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?\b/g, (d) => plainDate(d))
    .replace(/\b(RUN|C|D)-[A-Z]-\d+\b/g, "")
    .replace(/\b(for|of) P-\d+\b/g, "$1 this patient")
    .replace(/\s*\(?\bP-\d+\)?/g, "")
    .replace(/\bR-\d+\b/g, "a rule you taught it")
    .replace(/\bA\d+\b:?\s*/g, "")
    .replace(/\bFinder\b/g, "the first read")
    .replace(/\bAuditor\b/g, "the second check")
    .replace(/\bre-extracted\b/g, "read again")
    .replace(/\bquote\b/gi, "wording")
    .replace(/\bIMPRESSION\b/g, "the summary")
    .replace(SECTION_WORDS, (w) => w.charAt(0) + w.slice(1).toLowerCase())
    .replace(/\s{2,}/g, " ")
    .replace(/^\s*[;:,]\s*/, "")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}
