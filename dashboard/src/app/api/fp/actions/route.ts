// Writes the doctor's decisions, learned rules and labels to the Sim tables (docs/contract.md).
// The store calls this after each change it already shows on screen. Rules pass the backend's guard
// (backend/lib/frontpage.js newRule): empty, duplicate, conflicting or instruction-like rules are refused.
// If FP_LEARNER_WORKFLOW_ID is set, a rule goes to that Sim workflow instead of straight into fp_rules.
import FP from "@/lib/backend/frontpage.js";
import { deleteRow, findRow, insertRow, listRows, runWorkflow, simConfigured, updateRow } from "@/lib/sim-server";

const CARD_FIELDS = new Set(["status", "doctor_note", "summary", "items", "order_draft", "email_subject", "email_body", "booking", "labels", "urgency"]);
const STATUSES = new Set(["waiting", "approved", "edited", "rejected", "already_done", "needs_review"]);

type Op = {
  op?: string;
  card_id?: string;
  patch?: Record<string, unknown>;
  rule?: { rule?: string; applies_when?: string; learned_from?: string; doctor_feedback?: string; created_at?: string };
  label_id?: string;
  label?: { label_id: string; name: string; color: string };
  card_ids?: string[];
};

const ok = (extra: Record<string, unknown> = {}) => Response.json({ ok: true, ...extra });
const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  if (!simConfigured()) return fail("Sim is not configured on this server");
  let op: Op;
  try {
    op = (await request.json()) as Op;
  } catch {
    return fail("body is not JSON");
  }
  try {
    switch (op.op) {
      case "card.update": {
        const patch = Object.fromEntries(Object.entries(op.patch ?? {}).filter(([k]) => CARD_FIELDS.has(k)));
        if (patch.status !== undefined && !STATUSES.has(String(patch.status))) return fail(`unknown card status ${String(patch.status)}`);
        const row = await findRow("cards", "card_id", op.card_id);
        if (!row) return fail(`card ${op.card_id} is not in fp_cards`, 404);
        await updateRow("cards", row, patch);
        return ok();
      }
      case "rule.add": {
        const rule = op.rule ?? {};
        const learner = process.env.FP_LEARNER_WORKFLOW_ID;
        if (learner) {
          // the team's Learning Manager takes { card_id, doctor_action, doctor_feedback }
          const learnedFrom = await findRow("cards", "card_id", rule.learned_from);
          await runWorkflow(learner, {
            card_id: rule.learned_from ?? "",
            doctor_action: String(learnedFrom?.data.status ?? ""),
            doctor_feedback: rule.doctor_feedback ?? rule.rule ?? "",
          });
          return ok({ via: "learner workflow" });
        }
        const rules = (await listRows("rules")).map((r) => r.data);
        const card = await findRow("cards", "card_id", rule.learned_from);
        const res = FP.newRule({
          rules,
          card: card ? [card.data] : [],
          proposed: { rule: rule.rule, applies_when: rule.applies_when },
          doctor_feedback: rule.doctor_feedback,
          created_at: rule.created_at,
        });
        if (!res.ok) return fail(`rule not saved: ${res.problems.join("; ")}`, 422);
        await insertRow("rules", res.rule_row);
        return ok({ rule_id: res.rule_row.rule_id, kind: res.kind, warnings: res.warnings });
      }
      case "label.create": {
        if (!op.label?.label_id || !op.label.name) return fail("label needs label_id and name");
        if (!(await findRow("labels", "label_id", op.label.label_id))) await insertRow("labels", { ...op.label });
        return ok();
      }
      case "label.update": {
        const row = await findRow("labels", "label_id", op.label_id);
        if (!row) return fail(`label ${op.label_id} is not in fp_labels`, 404);
        const patch = Object.fromEntries(Object.entries(op.patch ?? {}).filter(([k]) => k === "name" || k === "color"));
        await updateRow("labels", row, patch);
        return ok();
      }
      case "label.delete": {
        const row = await findRow("labels", "label_id", op.label_id);
        if (row) await deleteRow("labels", row);
        // deleting a label removes it from every card
        for (const c of await listRows("cards")) {
          const labels = Array.isArray(c.data.labels) ? (c.data.labels as string[]) : [];
          if (labels.includes(String(op.label_id))) await updateRow("cards", c, { labels: labels.filter((l) => l !== op.label_id) });
        }
        return ok();
      }
      case "label.restore": {
        if (!op.label?.label_id) return fail("label needs label_id");
        if (!(await findRow("labels", "label_id", op.label.label_id))) await insertRow("labels", { ...op.label });
        const ids = new Set(op.card_ids ?? []);
        for (const c of await listRows("cards")) {
          if (!ids.has(String(c.data.card_id))) continue;
          const labels = Array.isArray(c.data.labels) ? (c.data.labels as string[]) : [];
          if (!labels.includes(op.label.label_id)) await updateRow("cards", c, { labels: [...labels, op.label.label_id] });
        }
        return ok();
      }
      default:
        return fail(`unknown op ${String(op.op)}`);
    }
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e), 502);
  }
}
