import type { Metadata } from "next";
import { OverviewView } from "@/components/overview/overview-view";

export const metadata: Metadata = { title: "Overview · Frontpage" };

// Static shell. OverviewView reads the store on the client; anything that depends on the current
// time fills in after mount, so the prerendered HTML never changes between builds and visits.
export default function OverviewPage() {
  return <OverviewView />;
}
