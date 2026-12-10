import { getRuns } from "@/lib/data";
import { RunDetail } from "@/components/runs/run-detail";

// The sample runs are generated at build time. Runs from Sim render on demand and read the live data
// on the client (RunDetail).
export function generateStaticParams() {
  return getRuns().map((r) => ({ id: r.run_id }));
}

// Every known run is prerendered above; an unknown id may block briefly before showing 404.
export const instant = false;

export default async function RunPage({ params }: PageProps<"/runs/[id]">) {
  const { id } = await params;
  return <RunDetail id={id} />;
}
