import { Skeleton } from "@/components/ui/skeleton";

const WIDTHS = ["72%", "58%", "81%", "64%", "76%", "52%", "69%", "60%"];

/** Loading state shaped like the list: header, one group header, then rows. */
export function InboxSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading inbox" className="flex h-full min-w-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 border-b border-border px-4">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="ml-auto h-7 w-56 rounded-md" />
      </div>
      <div className="flex h-8 items-center gap-2 border-b border-border/60 px-4">
        <Skeleton className="size-3.5 rounded-sm" />
        <Skeleton className="h-3 w-14" />
      </div>
      {WIDTHS.map((w, i) => (
        <div key={i} className="flex h-9 items-center gap-2.5 px-4">
          <Skeleton className="size-3.5 rounded-sm" />
          <Skeleton className="h-3 w-32" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3" style={{ width: w }} />
          </div>
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}
