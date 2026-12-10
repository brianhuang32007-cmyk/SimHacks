"use client";

// Reads runs from the store: the sample runs, or the live Sim runs once loaded.
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import { CaseLearningPanel } from "@/components/runs/case-learning-panel";
import { RunReplay } from "@/components/runs/run-replay";
import { RunsTable } from "@/components/runs/runs-table";

export default function RunsPage() {
  const { runs } = useStore();
  const cases = getCases();
  return (
    <div className="flex-1 overflow-y-auto">
      <header className="sticky top-0 z-10 flex h-12 items-center border-b border-border bg-background/95 px-6 backdrop-blur-sm">
        <h1 className="text-[13px] font-medium">Agent runs</h1>
        <p className="ml-3 hidden truncate text-[12px] text-muted-foreground md:block">
          Each week, Frontpage reads every new report, checks its own work and prepares what you approve.
        </p>
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-6">
        <RunReplay cases={cases} runs={runs} />
        <CaseLearningPanel />
        <RunsTable runs={runs} cases={cases} />
      </div>
    </div>
  );
}
