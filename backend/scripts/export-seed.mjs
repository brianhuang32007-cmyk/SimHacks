// Writes the input tables as CSV from the dashboard's sample data (dashboard/src/data/fixtures.ts), so Sim,
// the dashboard and the tests all start from the same synthetic patients, documents and orders.
// Usage: node backend/scripts/export-seed.mjs
// Output: backend/seed/fp_patients.csv, fp_documents.csv, fp_orders.csv, fp_labels.csv (starter labels), and fp_rules.sample.csv (the three
// sample rules, for a quick case-B demo without first running case A and reviewing its cards).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.removeAllListeners("warning");
const fx = await import("../../dashboard/src/data/fixtures.ts");
const { DEFAULT_LABELS } = await import("../../dashboard/src/lib/labels.ts");
const tables = JSON.parse((await import("node:fs")).readFileSync(fileURLToPath(new URL("../seed/tables.json", import.meta.url)), "utf8"));
const out = fileURLToPath(new URL("../seed/", import.meta.url));

const cell = (v) => {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
function write(file, table, rows) {
  const cols = tables[table].columns.map((c) => c.name);
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => cell(r[c])).join(","))];
  writeFileSync(out + file, lines.join("\n") + "\n");
  console.log(`wrote backend/seed/${file}: ${rows.length} rows`);
}

write("fp_patients.csv", "fp_patients", fx.patients);
write("fp_documents.csv", "fp_documents", fx.documents);
write("fp_orders.csv", "fp_orders", fx.orders);
write("fp_rules.sample.csv", "fp_rules", fx.rules);
write("fp_labels.csv", "fp_labels", DEFAULT_LABELS);
const byCase = {};
for (const d of fx.documents) byCase[d.case_id] = (byCase[d.case_id] || 0) + 1;
console.log("documents per case:", JSON.stringify(byCase));
