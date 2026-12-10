// Starts the deployed Frontpage workflow on one case and waits for it, the way a judge would.
// Usage: SIM_API_KEY=... FP_WORKFLOW_ID=... node backend/scripts/run-case.mjs case-J
// Keep the key in your shell or a git-ignored .env*.local file, never in the repository.
// Runs asynchronously (a case can take 20+ minutes; a synchronous HTTP call would time out) and polls the
// status URL. A failed run can still answer HTTP 200, so success is read from the run's own status.
const caseId = process.argv[2] || "case-J";
const key = process.env.SIM_API_KEY;
const workflowId = process.env.FP_WORKFLOW_ID;
const base = process.env.SIM_ENDPOINT || "https://www.sim.ai";
if (!key || !workflowId) {
  console.error("Set SIM_API_KEY and FP_WORKFLOW_ID first.");
  process.exit(2);
}
const headers = { "X-API-Key": key, "Content-Type": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`${base}/api/v2/workflows/${workflowId}/execute`, { method: "POST", headers, body: JSON.stringify({ input: { case_id: caseId }, async: true }) });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") || 30);
      console.log(`rate limited; waiting ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`execute answered ${res.status}: ${JSON.stringify(body).slice(0, 500)}`);
    return body;
  }
  throw new Error("still rate limited after 3 tries");
}

const started = await post();
const d = started.data ?? started;
const statusUrl = d.statusUrl ?? d.links?.status ?? started.statusUrl;
console.log(`started ${caseId}: run ${d.runId ?? d.executionId ?? "?"}`);
if (!statusUrl) {
  console.log(JSON.stringify(started, null, 2).slice(0, 3000));
  process.exit(d.status === "failed" ? 1 : 0);
}

const url = new URL(statusUrl, base);
url.searchParams.set("includeOutput", "true");
let last = "";
const deadline = Date.now() + 95 * 60 * 1000;
while (Date.now() < deadline) {
  await sleep(10000);
  const res = await fetch(url, { headers });
  if (res.status === 429) continue;
  const body = await res.json().catch(() => ({}));
  const s = body.data ?? body;
  if (s.status !== last) console.log(`${new Date().toISOString().slice(11, 19)} ${s.status}`);
  last = s.status;
  if (["completed", "failed", "cancelled", "error"].includes(s.status)) {
    const out = s.output ?? {};
    const run = out.run_row ?? out.result ?? out;
    const keys = ["status", "docs_total", "cards", "items_found", "caught_by_auditor", "quotes_rejected", "repaired", "already_done", "needs_review", "rules_loaded", "rules_applied"];
    if (run && typeof run === "object" && "cards" in run) console.log(Object.fromEntries(keys.map((k) => [k, run[k]])));
    else console.log(JSON.stringify(out, null, 2).slice(0, 3000));
    if (s.error) console.log("error:", s.error);
    process.exit(s.status === "completed" ? 0 : 1);
  }
}
console.error("gave up waiting after 95 minutes");
process.exit(1);
