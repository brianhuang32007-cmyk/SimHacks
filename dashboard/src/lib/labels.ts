import type { Label, LabelColor } from "@/lib/types";

// Labels every clinic starts with. Doctors can add, rename and remove their own.
export const DEFAULT_LABELS: Label[] = [
  { label_id: "L-discuss", name: "Discuss with team", color: "blue" },
  { label_id: "L-docs", name: "Review with documentation", color: "purple" },
  { label_id: "L-call", name: "Call patient", color: "green" },
  { label_id: "L-records", name: "Waiting on records", color: "amber" },
  { label_id: "L-second", name: "Second opinion", color: "teal" },
  { label_id: "L-visit", name: "Raise at next visit", color: "gray" },
];

// A few labels already applied in the sample data, so the feature is visible on first open.
export const SAMPLE_CARD_LABELS: Record<string, string[]> = {
  "C-B-016": ["L-discuss", "L-call"],
  "C-B-015": ["L-call"],
  "C-B-011": ["L-docs"],
  "C-B-021": ["L-second"],
  "C-B-006": ["L-records"],
};

export const LABEL_COLORS: LabelColor[] = ["gray", "blue", "green", "amber", "red", "purple", "teal", "pink"];

// Dot and chip colors, as Tailwind classes. Muted so labels never compete with urgency.
export const LABEL_STYLE: Record<LabelColor, { dot: string; chip: string }> = {
  gray: { dot: "bg-zinc-400", chip: "bg-zinc-400/12 text-zinc-300 ring-zinc-400/20" },
  blue: { dot: "bg-sky-400", chip: "bg-sky-400/12 text-sky-300 ring-sky-400/20" },
  green: { dot: "bg-emerald-400", chip: "bg-emerald-400/12 text-emerald-300 ring-emerald-400/20" },
  amber: { dot: "bg-amber-400", chip: "bg-amber-400/12 text-amber-300 ring-amber-400/20" },
  red: { dot: "bg-rose-400", chip: "bg-rose-400/12 text-rose-300 ring-rose-400/20" },
  purple: { dot: "bg-violet-400", chip: "bg-violet-400/12 text-violet-300 ring-violet-400/20" },
  teal: { dot: "bg-teal-400", chip: "bg-teal-400/12 text-teal-300 ring-teal-400/20" },
  pink: { dot: "bg-pink-400", chip: "bg-pink-400/12 text-pink-300 ring-pink-400/20" },
};
