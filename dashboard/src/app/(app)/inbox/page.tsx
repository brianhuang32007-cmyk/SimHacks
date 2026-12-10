import { Suspense } from "react";
import type { Metadata } from "next";
import { InboxSkeleton } from "@/components/inbox/inbox-skeleton";
import { InboxView } from "@/components/inbox/inbox-view";

export const metadata: Metadata = { title: "Inbox · Frontpage" };

// The view, case and selected card live in the URL; InboxView reads them on the client,
// so the shell prerenders and the list streams in under this boundary.
export default function InboxPage() {
  return (
    <Suspense fallback={<InboxSkeleton />}>
      <InboxView />
    </Suspense>
  );
}
