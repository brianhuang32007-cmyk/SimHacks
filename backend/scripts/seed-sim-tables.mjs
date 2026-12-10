// Creates the seven Frontpage tables in the Sim workspace and loads the synthetic input rows.
// Usage:
//   sim login && sim configure --set-workspace <workspaceId>   (once)
//   node backend/scripts/export-seed.mjs                         (writes the CSVs)
//   node backend/scripts/seed-sim-tables.mjs                     (prints what it would do)
//   node backend/scripts/seed-sim-tables.mjs --yes               (does it)
//   node backend/scripts/seed-sim-tables.mjs --yes --with-sample-rules   (also loads R-001..R-003)
// It skips any table whose name already exists, so it is safe to re-run and never overwrites a teammate's
// table. Created table IDs go to backend/.env.tables.local (ignored by git), never into the repository.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const yes = process.argv.includes("--yes");
const withRules = process.argv.includes("--with-sample-rules");
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const tables = JSON.parse(readFileSync(here("../seed/tables.json"), "utf8"));
const loads = { fp_patients: "fp_patients.csv", fp_documents: "fp_documents.csv", fp_orders: "fp_orders.csv", fp_labels: "fp_labels.csv", ...(withRules ? { fp_rules: "fp_rules.sample.csv" } : {}) };

const sim = (args) => execFileSync("sim", [...args, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const idOf = (o) => o?.id ?? o?.tableId ?? o?.table?.id ?? o?.data?.id ?? o?.data?.table?.id ?? null;

if (!yes) console.log("Dry run. Re-run with --yes to create tables and load rows.\n");
let existing = [];
try {
  const listed = JSON.parse(sim(["tables", "list"]));
  existing = (Array.isArray(listed) ? listed : listed.tables ?? listed.data ?? []).map((t) => ({ name: t.name, id: idOf(t) }));
} catch (e) {
  console.error("Could not list tables. Run `sim login` and `sim configure --set-workspace <id>` first.");
  if (yes) process.exit(13);
}

const ids = {};
for (const [name, def] of Object.entries(tables)) {
  if (name.startsWith("_")) continue;
  const found = existing.find((t) => t.name === name);
  if (found) {
    console.log(`= ${name} exists (${found.id}); not touched`);
    ids[name] = found.id;
    continue;
  }
  const schema = JSON.stringify({ columns: def.columns });
  console.log(`+ sim tables create --name ${name} --schema '<${def.columns.length} columns>'`);
  if (yes) ids[name] = idOf(JSON.parse(sim(["tables", "create", "--name", name, "--description", def.description, "--schema", schema])));
  const csv = loads[name];
  if (!csv) continue;
  const path = here(`../seed/${csv}`);
  if (!existsSync(path)) throw new Error(`missing ${csv}; run node backend/scripts/export-seed.mjs first`);
  console.log(`  sim tables import backend/seed/${csv} --table-id ${ids[name] ?? "<new id>"}`);
  if (yes) sim(["tables", "import", path, "--table-id", ids[name]]);
}

if (yes) {
  const env = Object.entries(ids).map(([n, id]) => `FP_TABLE_${n.replace(/^fp_/, "").toUpperCase()}=${id}`).join("\n") + "\n";
  writeFileSync(here("../.env.tables.local"), env);
  console.log("\nTable IDs written to backend/.env.tables.local (git-ignored):\n" + env);
}
