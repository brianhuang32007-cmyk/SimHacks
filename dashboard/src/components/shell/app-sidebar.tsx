"use client";

import { Suspense, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronsUpDown,
  CircleAlert,
  CircleCheck,
  FileText,
  Inbox,
  ScanSearch,
  Search,
  ShieldAlert, LayoutDashboard, } from "lucide-react";
import { CommandMenu } from "@/components/command-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { VIEWS, clockTime, getView, inboxHref, latestRun, resolveCaseId, type ViewKey } from "@/components/inbox/model";

const VIEW_ICONS: Record<ViewKey, ComponentType<{ className?: string; strokeWidth?: number }>> = {
  needs: Inbox,
  urgent: CircleAlert,
  buried: ScanSearch,
  review: ShieldAlert,
  ordered: CalendarCheck,
  done: CircleCheck,
};

const PAGES = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/runs", label: "Runs", icon: Activity },
  { href: "/rules", label: "Rulebook", icon: BookOpen },
  { href: "/documents", label: "Documents", icon: FileText },
];

const rowBase =
  "group flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] outline-none transition-colors duration-100 ease-out hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent";

export function AppSidebar() {
  return (
    <aside
      aria-label="Main"
      className="flex w-[232px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      <Suspense fallback={<SidebarSkeleton />}>
        <SidebarContent />
      </Suspense>
    </aside>
  );
}

function SidebarContent() {
  const pathname = usePathname();
  const params = useSearchParams();
  const { cards, rules } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const caseId = resolveCaseId(params.get("case"));
  const activeView = pathname === "/inbox" ? getView(params.get("view")).key : null;
  const caseCards = cards.filter((c) => c.case_id === caseId);

  return (
    <>
      <div className="flex flex-col gap-2 px-3 pt-3 pb-2">
        <Link
          href={inboxHref({ caseId })}
          className="w-fit rounded-sm px-1 text-[14px] font-semibold tracking-[-0.015em] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          Frontpage
        </Link>
        <CaseSwitcher caseId={caseId} />
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex h-7 items-center gap-2 rounded-md border border-sidebar-border bg-background/40 px-2 text-[12px] text-muted-foreground outline-none transition-colors duration-100 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent"
        >
          <Search className="size-3.5" />
          <span>Search or jump to</span>
          <span className="ml-auto inline-flex gap-0.5">
            <Kbd className="h-4 min-w-4 text-[10px]">⌘</Kbd>
            <Kbd className="h-4 min-w-4 text-[10px]">K</Kbd>
          </span>
        </button>
      </div>

      <nav aria-label="Views" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-2">
        <div className="flex flex-col gap-px">
          <SectionLabel>Inbox</SectionLabel>
          {VIEWS.map((v) => {
            const Icon = VIEW_ICONS[v.key];
            const count = caseCards.filter(v.match).length;
            const active = activeView === v.key;
            return (
              <Link
                key={v.key}
                href={inboxHref({ view: v.key, caseId })}
                aria-current={active ? "page" : undefined}
                className={cn(rowBase, active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent")}
              >
                <Icon
                  className={cn("size-3.5 shrink-0", active ? "text-foreground" : "text-muted-foreground")}
                  strokeWidth={1.75}
                />
                <span className="truncate">{v.label}</span>
                <span
                  className={cn(
                    "ml-auto font-mono text-[11px] tabular-nums",
                    v.key === "urgent" && count > 0 ? "text-urgent" : "text-muted-foreground",
                    count === 0 && "opacity-50",
                  )}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        <div className="flex flex-col gap-px">
          <SectionLabel>Agent</SectionLabel>
          {PAGES.map((p) => {
            const active = pathname === p.href || pathname.startsWith(`${p.href}/`);
            return (
              <Link
                key={p.href}
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={cn(rowBase, active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent")}
              >
                <p.icon className={cn("size-3.5 shrink-0", active ? "text-foreground" : "text-muted-foreground")} strokeWidth={1.75} />
                <span>{p.label}</span>
                {p.href === "/rules" && (
                  <span className="ml-auto font-mono text-[11px] text-muted-foreground tabular-nums">
                    {rules.filter((r) => r.active).length}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <AgentStatus caseId={caseId} />
      <CommandMenu open={menuOpen} onOpenChange={setMenuOpen} />
    </>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="px-2 pt-1 pb-1 text-[11px] font-medium text-muted-foreground">{children}</div>;
}

function CaseSwitcher({ caseId }: { caseId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const cases = getCases();
  const current = cases.find((c) => c.case_id === caseId);
  const view = pathname === "/inbox" ? getView(params.get("view")).key : "needs";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="flex h-8 items-center gap-2 rounded-md px-1 text-left outline-none transition-colors duration-100 hover:bg-sidebar-accent/60 focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent aria-expanded:bg-sidebar-accent"
          />
        }
      >
        <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-muted font-mono text-[10px] text-foreground">
          {current?.case_id.slice(-1) ?? "?"}
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-[12.5px] text-foreground">{current?.label ?? "No case"}</span>
        </span>
        <ChevronsUpDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64" align="start">
        {cases.map((c) => (
          <DropdownMenuItem
            key={c.case_id}
            onClick={() => router.push(inboxHref({ view, caseId: c.case_id }))}
            className="items-start gap-2 py-1.5"
          >
            <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-muted font-mono text-[10px] text-foreground">
              {c.case_id.slice(-1)}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[12.5px] text-foreground">{c.label}</span>
              <span className="text-[11px] leading-snug text-muted-foreground">{c.description}</span>
            </span>
            {c.case_id === caseId && <Check className="mt-0.5 ml-auto size-3.5 text-muted-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AgentStatus({ caseId }: { caseId: string }) {
  const run = latestRun(caseId);
  if (!run) {
    return (
      <div className="flex h-10 items-center gap-2 border-t border-sidebar-border px-4 text-[12px] text-muted-foreground">
        <span className="size-1.5 rounded-full bg-muted-foreground/60" />
        Agent idle. No runs yet.
      </div>
    );
  }
  const running = run.status === "running";
  const failed = run.status === "failed";
  return (
    <Link
      href={`/runs/${run.run_id}`}
      className="flex h-10 items-center gap-2 border-t border-sidebar-border px-4 text-[12px] text-muted-foreground outline-none transition-colors duration-100 hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset"
    >
      <span
        aria-hidden
        className={cn(
          "size-1.5 shrink-0 rounded-full",
          running ? "animate-pulse bg-primary" : failed ? "bg-urgent" : "bg-ok",
        )}
      />
      <span className={cn("truncate", failed && "text-urgent")}>
        {running ? `Agent reading, ${run.cards} cards so far` : failed ? "Last run failed" : "Agent idle"}
      </span>
      <span className="ml-auto font-mono text-[11px] tabular-nums">
        {running ? `${run.docs_total} docs` : clockTime(run.finished_at ?? run.started_at)}
      </span>
    </Link>
  );
}

function SidebarSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-3 px-3 pt-3">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-7 w-full" />
      <div className="mt-2 flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-5 w-full" />
        ))}
      </div>
    </div>
  );
}
