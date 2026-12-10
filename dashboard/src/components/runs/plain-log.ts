// Turns the agents' technical log lines into short sentences a doctor can read.
// The raw text stays in the data; only what is shown on screen changes.
import type { ApprovalCard, RunLogEntry } from "@/lib/types";

const CHECK_PROBLEM: Record<string, string> = {
  due_date_math: "A due date did not add up",
  quote_in_document: "A quote did not match the report word for word",
  summary_length: "The summary was too long",
  email_safe_wording: "The patient email needed calmer wording",
  existing_order_lookup: "The check for already scheduled tests failed",
};

const REPAIRS: [RegExp, string][] = [
  [/^Recomputed due dates/i, "Recalculated the due dates"],
  [/^Re-extracted the quote/i, "Copied the quote again, word for word, from the report"],
  [/^Rewrote the summary/i, "Shortened the summary"],
  [/^Re-read the document for a single interval/i, "Re-read the report to find one clear time frame"],
  [/^Rewrote the patient email/i, "Rewrote the patient email in plain, calm words"],
];

const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2 hours ago", "3 days ago"; falls back to "Dec 8, 2026" before the clock is known. */
export function timeAgo(iso: string, now: number | null): string {
  const d = new Date(iso);
  if (now === null) return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  const min = Math.floor(Math.max(0, now - d.getTime()) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${n(min, "minute", "minutes")} ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${n(h, "hour", "hours")} ago`;
  const days = Math.floor(h / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** "by Dec 22" (or "by Mar 7, 2027" outside this year) from the card's first dated follow-up. */
export function dueBy(card: ApprovalCard): string {
  const item = card.items.find((i) => i.due_to || i.due_from);
  const iso = item?.due_to ?? item?.due_from;
  if (!iso) return "";
  const [y, m, day] = iso.slice(0, 10).split("-").map(Number);
  // Compare with the year the card was made, not the clock, so the page can be prerendered.
  const cardYear = Number(card.created_at.slice(0, 4));
  return `by ${MONTHS[m - 1]} ${day}${y === cardYear ? "" : `, ${y}`}`;
}
const possessive = (card: ApprovalCard | null) => {
  if (!card) return "";
  const name = card.patient_label.split(",")[0].trim();
  return `${name}'s `;
};

export function plainLog(e: RunLogEntry, card: ApprovalCard | null): string {
  const d = e.detail;
  const who = possessive(card);
  switch (e.step) {
    case "plan": {
      const rules = /Loaded (\d+)/.exec(d)?.[1];
      const docs = /(\d+) documents/.exec(d)?.[1];
      const lessons = rules ? Number(rules) : 0;
      return `Started reading ${docs ?? "the"} reports, ${
        lessons ? `using ${n(lessons, "lesson", "lessons")} learned from your edits` : "with nothing learned yet"
      }.`;
    }
    case "read": {
      const title = /^Read (.+?) in full/.exec(d)?.[1] ?? "the report";
      const lower = /^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title;
      return `Read ${who || "the "}${lower} from start to finish.`;
    }
    case "find": {
      if (/no follow-up/i.test(d)) return "The first read found no follow-up.";
      const count = Number(/(\d+) follow-up/.exec(d)?.[1] ?? 1);
      const sections = [...d.matchAll(/in ([A-Z][A-Z /&-]+)/g)].map((m) => m[1].trim());
      const deep = sections.some((s) => s !== "IMPRESSION");
      return `Found ${n(count, "follow-up", "follow-ups")}${deep ? ", deep in the report" : " in the summary"}.`;
    }
    case "audit": {
      const what = /\(([^)]+)\)/.exec(d)?.[1];
      return `The second check re-read the report and caught a follow-up the first read missed${what ? `: ${what}` : ""}.`;
    }
    case "verify": {
      const name = /(?:Check|Re-check) (\w+)/.exec(d)?.[1] ?? "";
      if (/^Re-check/.test(d)) {
        return /failed again/.test(d)
          ? "Still unclear after a second try, so it is marked for you to read."
          : "Checked again: fixed.";
      }
      return `${CHECK_PROBLEM[name] ?? "A check failed"}, so it fixed it.`;
    }
    case "repair":
      return `${REPAIRS.find(([re]) => re.test(d))?.[1] ?? d}.`;
    case "prepare":
      if (/already ordered/.test(d)) return "Already scheduled, so no new order is needed.";
      if (/needs review/.test(d)) return `Prepared ${who || "a "}card and marked it for you to read carefully.`;
      return `Prepared ${who || "a "}card for you to approve.`;
    case "finish": {
      const nums = /(\d+) cards ready: (\d+) waiting, (\d+) already ordered, (\d+) needs review; (\d+) documents/.exec(d);
      if (!nums) return "Finished.";
      const [, , waiting, done, review, none] = nums.map(Number);
      return `Finished: ${waiting} for you to approve, ${done} already scheduled, ${review} to read carefully, ${n(
        none,
        "report",
        "reports",
      )} with no follow-up.`;
    }
    case "learn":
      return "Saved a lesson from your edit for next time.";
    default:
      return d;
  }
}
