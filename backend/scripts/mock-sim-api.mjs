// A local stand-in for the Sim tables API, to try the dashboard's live mode without Sim credentials.
// Usage:
//   node backend/scripts/mock-sim-api.mjs                 (listens on http://127.0.0.1:4010)
//   cd dashboard && SIM_ENDPOINT=http://127.0.0.1:4010 SIM_API_KEY=mock SIM_WORKSPACE_ID=mock npm run dev
// Endpoints and shapes follow the Sim CLI's generated v2 API types: GET /api/v2/tables, and GET, POST,
// PATCH, DELETE on /api/v2/tables/{id}/rows. Rows live in memory and reset on restart.
// Seed: the sample patients, documents, orders, rules and labels, plus a mock run (RUN-B-MOCK) made by the
// agent workflow's own code blocks on case B, with the sample cards standing in for the model calls.
// Everything here is synthetic sample data, not a real run.
import http from "node:http";
import { readFileSync } from "node:fs";

process.removeAllListeners("warning");
const PORT = Number(process.env.PORT || 4010);
const KEY = "mock";
const fx = await import("../../dashboard/src/data/fixtures.ts");
const { DEFAULT_LABELS } = await import("../../dashboard/src/lib/labels.ts");
const dir = new URL("../../workflows/frontpage-agent/functions/", import.meta.url);
const block = (name) => new Function("$ref", "$env", readFileSync(new URL(name, dir), "utf8"));
const wrap = (xs) => xs.map((x, i) => ({ id: `row_${i}`, data: x }));

// a mock run through the agent workflow's Check items, Build card and Finish run blocks
const reports = fx.documents.filter((d) => d.case_id === "case-B");
const ref = {
  loadorders: { rows: wrap(fx.orders) },
  loadpatients: { rows: wrap(fx.patients) },
  makerun: { result: { runId: "RUN-B-MOCK", caseId: "case-B", startedAt: new Date().toISOString(), docs: reports.length, rules: fx.rules.map((r) => ({ rule_id: r.rule_id, rule: r.rule, applies_when: r.applies_when })) } },
};
const cards = [];
const results = [];
for (const row of wrap(reports)) {
  ref.loop = { currentItem: row };
  const sample = fx.cards.find((c) => c.doc_id === row.data.doc_id);
  const read = (by) => (sample ? sample.items.filter((x) => x.found_by === by || x.found_by === "both").map((x) => ({ quote: x.quote, section: x.section, action_type: x.action_type, action: x.action, urgency: x.urgency })) : []);
  ref.finder = { items: read("finder") };
  ref.secondread = { items: read("auditor") };
  ref.checkitems = { result: block("check-items.js")(ref, {}) };
  const iteration = [ref.checkitems];
  if (ref.checkitems.result.hasItems) {
    ref.preparer = { summary: sample.summary, order_draft: sample.order_draft, email_subject: sample.email_subject, email_body: sample.email_body, booking: sample.booking, rules_applied: sample.rules_applied.filter((r) => r.rule_id !== "R-003") };
    const built = block("build-card.js")(ref, {});
    iteration.push({ result: built });
    cards.push(built.row);
  }
  results.push(iteration);
}
ref.loadruncards = { rows: wrap(cards) };
ref.eachreport = { results };
const run = block("finish-run.js")(ref, {}).row;

let n = 0;
const seed = { fp_patients: fx.patients, fp_documents: fx.documents, fp_orders: fx.orders, fp_rules: fx.rules, fp_labels: DEFAULT_LABELS, fp_cards: cards, fp_runs: [run] };
const store = Object.fromEntries(Object.entries(seed).map(([name, list]) => [`tbl_${name}`, { name, rows: list.map((d) => ({ id: `r${++n}`, data: structuredClone(d), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })) }]));
const send = (res, code, body) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

http
  .createServer(async (req, res) => {
    if (req.headers["x-api-key"] !== KEY) return send(res, 401, { error: { code: "UNAUTHORIZED", message: "x-api-key must be 'mock'" } });
    const url = new URL(req.url, "http://localhost");
    let body = "";
    for await (const chunk of req) body += chunk;
    const json = body ? JSON.parse(body) : {};
    const m = url.pathname.match(/^\/api\/v2\/tables(?:\/([^/]+)\/rows(?:\/([^/]+))?)?$/);
    if (!m) return send(res, 404, { error: { message: "not a tables route" } });
    const [, tableId, rowId] = m;
    if (!tableId) return send(res, 200, { data: Object.entries(store).map(([id, t]) => ({ id, name: t.name })), nextCursor: null });
    const table = store[tableId];
    if (!table) return send(res, 404, { error: { message: `no table ${tableId}` } });
    if (req.method === "GET" && !rowId) return send(res, 200, { data: table.rows, nextCursor: null });
    if (req.method === "POST" && !rowId) {
      const row = { id: `r${++n}`, data: json.data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      table.rows.push(row);
      return send(res, 200, { data: row });
    }
    const row = table.rows.find((r) => r.id === rowId);
    if (!row) return send(res, 404, { error: { message: `no row ${rowId}` } });
    if (req.method === "GET") return send(res, 200, { data: row });
    if (req.method === "PATCH") {
      row.data = { ...row.data, ...json.data };
      row.updatedAt = new Date().toISOString();
      return send(res, 200, { data: row });
    }
    if (req.method === "DELETE") {
      table.rows = table.rows.filter((r) => r !== row);
      return send(res, 200, { data: { id: rowId, deleted: true } });
    }
    send(res, 405, { error: { message: "method not allowed" } });
  })
  .listen(PORT, "127.0.0.1", () => {
    console.log(`Mock Sim tables API on http://127.0.0.1:${PORT} (${cards.length} cards in ${run.run_id}; ${run.needs_review} for a careful read)`);
    console.log(`Dashboard: cd dashboard && SIM_ENDPOINT=http://127.0.0.1:${PORT} SIM_API_KEY=${KEY} SIM_WORKSPACE_ID=mock npm run dev`);
  });
