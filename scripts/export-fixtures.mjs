// Exports dashboard sample data to fixtures/. Usage: node scripts/export-fixtures.mjs
// fixtures/expected/ holds ANSWERS (fixture cards). Never give those files to an agent.
process.removeAllListeners("warning");
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fx = await import(join(root, "dashboard/src/data/fixtures.ts"));
const { cases, patients, documents, orders, rules, cards } = fx;
const labels = fx.labels;

const COLS = {
  fp_patients: ["patient_id", "name", "age", "sex", "smoker", "pcp"],
  fp_documents: ["doc_id", "case_id", "patient_id", "doc_type", "ordered_for", "doc_date", "title", "text"],
  fp_orders: ["order_id", "patient_id", "order_type", "description", "ordered_date", "status"],
  fp_rules: ["rule_id", "rule", "applies_when", "learned_from", "doctor_feedback", "active", "created_at"],
  fp_labels: ["label_id", "name", "color"],
};
const pick = (rows, cols) => rows.map((r) => Object.fromEntries(cols.map((c) => [c, r[c] ?? null])));
const data = {
  fp_patients: pick(patients, COLS.fp_patients),
  fp_documents: pick(documents, COLS.fp_documents),
  fp_orders: pick(orders, COLS.fp_orders),
  fp_rules: pick(rules, COLS.fp_rules),
};
if (Array.isArray(labels) && labels.length) data.fp_labels = pick(labels, COLS.fp_labels);

const cell = (v) => {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows, cols) => [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
const writeJson = (p, o) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, JSON.stringify(o, null, 2) + "\n"); };

const counts = {};
for (const [name, rows] of Object.entries(data)) {
  writeJson(join(root, "fixtures/seed", `${name}.json`), rows);
  writeFileSync(join(root, "fixtures/seed", `${name}.csv`), toCsv(rows, COLS[name]));
  counts[`seed/${name}`] = rows.length;
}
for (const c of cases) {
  const id = c.case_id;
  const docs = data.fp_documents.filter((d) => d.case_id === id);
  const pids = new Set(docs.map((d) => d.patient_id));
  const pts = data.fp_patients.filter((p) => pids.has(p.patient_id));
  const ords = data.fp_orders.filter((o) => pids.has(o.patient_id));
  writeJson(join(root, "fixtures/cases", `${id}.json`), { case_id: id, documents: docs, patients: pts, orders: ords });
  const cc = cards.filter((k) => k.case_id === id);
  writeJson(join(root, "fixtures/expected", `cards-${id}.json`), cc);
  counts[`cases/${id}`] = `docs ${docs.length}, patients ${pts.length}, orders ${ords.length}`;
  counts[`expected/cards-${id}`] = cc.length;
}
console.log(counts);
