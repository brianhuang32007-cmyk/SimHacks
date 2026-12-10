// Live Frontpage data from the Sim tables, for the store to load and refresh.
// Answers { live: false } when the server has no Sim credentials, so the dashboard keeps the sample data.
import { loadDataset, simConfigured } from "@/lib/sim-server";

export async function GET(request: Request) {
  void request.url; // read per request, never prerendered
  if (!simConfigured()) return Response.json({ live: false });
  try {
    const data = await loadDataset();
    return Response.json({ live: true, ...data }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return Response.json({ live: false, error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
