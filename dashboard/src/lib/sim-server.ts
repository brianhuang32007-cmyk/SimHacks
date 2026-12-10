// Server-only access to the Frontpage tables in Sim (docs/contract.md). Only the /api/fp route handlers
// import this file: it reads SIM_API_KEY, which must never reach the browser.
// Configure in dashboard/.env.local (see .env.example). Without it the dashboard stays on the sample data.
import { cases as sampleCases } from "@/data/fixtures";
import type { Dataset } from "@/lib/data";
import type { ApprovalCard, CaseInfo, ClinicalDocument, ExistingOrder, Label, Patient, Rule, Run } from "@/lib/types";

export const TABLES = {
  patients: "fp_patients",
  documents: "fp_documents",
  orders: "fp_orders",
  cards: "fp_cards",
  runs: "fp_runs",
  rules: "fp_rules",
  labels: "fp_labels",
} as const;
export type TableKey = keyof typeof TABLES;
export interface Row {
  id: string;
  data: Record<string, unknown>;
}

const endpoint = () => (process.env.SIM_ENDPOINT || "https://www.sim.ai").replace(/\/$/, "");
const apiKey = () => process.env.SIM_API_KEY || "";
const workspace = () => process.env.SIM_WORKSPACE_ID || "";
export const simConfigured = () => Boolean(apiKey() && workspace());

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(endpoint() + path, {
    ...init,
    cache: "no-store",
    headers: { "x-api-key": apiKey(), "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!res.ok) {
    const detail = typeof body === "string" ? body : JSON.stringify(body);
    throw new Error(`Sim ${init?.method ?? "GET"} ${path.split("?")[0]} answered ${res.status}: ${detail.slice(0, 200)}`);
  }
  return body as T;
}

// Table IDs: FP_TABLE_<NAME> overrides, otherwise looked up by name in the workspace (cached 5 minutes).
let ids: Partial<Record<TableKey, string>> = {};
let idsAt = 0;
async function tableId(k: TableKey): Promise<string> {
  const fromEnv = process.env[`FP_TABLE_${k.toUpperCase()}`];
  if (fromEnv) return fromEnv;
  if (!ids[k] || Date.now() - idsAt > 5 * 60_000) {
    const found: Partial<Record<TableKey, string>> = {};
    let cursor: string | null = null;
    do {
      const q = new URLSearchParams({ workspaceId: workspace(), limit: "100" });
      if (cursor) q.set("cursor", cursor);
      const page: { data: { id: string; name: string }[]; nextCursor: string | null } = await api(`/api/v2/tables?${q}`);
      for (const t of page.data ?? []) {
        for (const key of Object.keys(TABLES) as TableKey[]) if (t.name === TABLES[key]) found[key] = t.id;
      }
      cursor = page.nextCursor ?? null;
    } while (cursor);
    ids = found;
    idsAt = Date.now();
  }
  const id = ids[k];
  if (!id) throw new Error(`table ${TABLES[k]} is not in the Sim workspace (run backend/scripts/seed-sim-tables.mjs)`);
  return id;
}

export async function listRows(k: TableKey): Promise<Row[]> {
  const id = await tableId(k);
  const out: Row[] = [];
  let cursor: string | null = null;
  do {
    const q = new URLSearchParams({ workspaceId: workspace(), limit: "100" });
    if (cursor) q.set("cursor", cursor);
    const page: { data: Row[]; nextCursor: string | null } = await api(`/api/v2/tables/${id}/rows?${q}`);
    out.push(...(page.data ?? []));
    cursor = page.nextCursor ?? null;
  } while (cursor);
  return out;
}

export async function findRow(k: TableKey, column: string, value: unknown): Promise<Row | null> {
  return (await listRows(k)).find((r) => r.data[column] === value) ?? null;
}

export async function insertRow(k: TableKey, data: Record<string, unknown>) {
  return api(`/api/v2/tables/${await tableId(k)}/rows`, { method: "POST", body: JSON.stringify({ workspaceId: workspace(), data }) });
}

// Sends the whole merged row, so the result is right whether Sim merges or replaces on PATCH.
export async function updateRow(k: TableKey, row: Row, patch: Record<string, unknown>) {
  return api(`/api/v2/tables/${await tableId(k)}/rows/${row.id}`, {
    method: "PATCH",
    body: JSON.stringify({ workspaceId: workspace(), data: { ...row.data, ...patch } }),
  });
}

export async function deleteRow(k: TableKey, row: Row) {
  const q = new URLSearchParams({ workspaceId: workspace() });
  return api(`/api/v2/tables/${await tableId(k)}/rows/${row.id}?${q}`, { method: "DELETE" });
}

export async function runWorkflow(workflowId: string, input: Record<string, unknown>) {
  return api(`/api/v2/workflows/${workflowId}/execute`, { method: "POST", body: JSON.stringify({ input, async: true }) });
}

// json columns may come back parsed or as text
function json<T>(v: unknown, fallback: T): T {
  if (v === null || v === undefined || v === "") return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return v as T;
}
const bool = (v: unknown) => v === true || v === "true" || v === 1;
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export async function loadDataset(): Promise<Dataset> {
  const keys = Object.keys(TABLES) as TableKey[];
  const all = await Promise.all(keys.map((k) => listRows(k).catch((e) => (k === "labels" ? [] : Promise.reject(e)))));
  const t = Object.fromEntries(keys.map((k, i) => [k, all[i].map((r) => r.data)])) as Record<TableKey, Record<string, unknown>[]>;

  const patients = t.patients.map((d) => ({ ...d, age: num(d.age), smoker: bool(d.smoker) }) as unknown as Patient);
  const documents = (t.documents as unknown as ClinicalDocument[]).sort((a, b) => a.doc_id.localeCompare(b.doc_id));
  const orders = t.orders as unknown as ExistingOrder[];
  const cards = t.cards
    .map((d) => ({
      ...d,
      items: json(d.items, []),
      checks: json(d.checks, []),
      rules_applied: json(d.rules_applied, []),
      labels: json(d.labels, []),
      doctor_note: str(d.doctor_note),
    }) as unknown as ApprovalCard)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const runs = t.runs
    .map((d) => ({
      ...d,
      log: json(d.log, []),
      finished_at: d.finished_at ? str(d.finished_at) : null,
      ...Object.fromEntries(["docs_total", "cards", "items_found", "caught_by_auditor", "quotes_rejected", "repaired", "already_done", "needs_review", "rules_loaded", "rules_applied"].map((k) => [k, num(d[k])])),
    }) as unknown as Run)
    .sort((a, b) => a.started_at.localeCompare(b.started_at));
  const rules = t.rules.map((d) => ({ ...d, active: bool(d.active) }) as unknown as Rule);
  const labels = t.labels as unknown as Label[];

  // Cases are not a table: every case_id seen in documents or runs, with the sample labels where they match.
  const known = new Map<string, CaseInfo>(sampleCases.map((c) => [c.case_id, c]));
  const caseIds = [...new Set([...documents.map((d) => d.case_id), ...runs.map((r) => r.case_id)])].filter(Boolean).sort();
  const cases = caseIds.map(
    (id) =>
      known.get(id) ?? {
        case_id: id,
        label: id.replace(/^case-/i, "Case "),
        description: `${documents.filter((d) => d.case_id === id).length} reports`,
      },
  );
  return { cases, patients, documents, orders, cards, runs, rules, labels };
}
