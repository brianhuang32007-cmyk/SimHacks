"use client";

import Link from "next/link";
import { useEffect } from "react";
import { CircleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function OverviewError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div className="flex max-w-sm flex-col items-center gap-2 rounded-lg border border-border bg-card px-6 py-8 text-center">
        <CircleAlert aria-hidden className="size-4 text-urgent" />
        <p className="text-[13px] font-medium">The overview could not load</p>
        <p className="text-[12px] text-muted-foreground">
          The run data did not come through. No cards or decisions were changed. Try again, or open the inbox
          directly.
        </p>
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={() => retry()}>
            Try again
          </Button>
          <Link href="/inbox" className={buttonVariants({ size: "sm", variant: "outline" })}>
            Open inbox
          </Link>
        </div>
      </div>
    </div>
  );
}
