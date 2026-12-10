"use client";

import { Suspense, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, BookOpen, CalendarCheck, Check, ChevronsUpDown, CircleAlert, CircleCheck, FileText, Inbox, LayoutDashboard, Menu, Plus, ScanSearch, Search, ShieldAlert, Workflow } from "lucide-react";
import { CommandMenu } from "@/components/command-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useNow } from "@/components/inbox/bridge";
import { CreateLabelDialog, LabelDot } from "@/components/inbox/label-menu";
import {
  VIEWS,
  getView,
  inboxHref,
  latestRun,
  needsDoctor,
  resolveCaseId,
  timeAgo,
  type ViewKey,
} from "@/components/inbox/model";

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
  { href: "/system", label: "How it works", icon: Workflow },
  { href: "/runs", label: "Agent runs", icon: Activity },
  { href: "/rules", label: "What it learned", icon: BookOpen },
  { href: "/documents", label: "All reports", icon: FileText },
];

const rowBase =
  "group flex h-7 w-full items-center gap-2 rounded-md px-2 text-[13px] outline-none transition-colors duration-100 ease-out hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent";

export function AppSidebar() {
  return (
    <aside
      aria-label="Main"
      className="hidden w-[232px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex"
    >
      <Suspense fallback={<SidebarSkeleton />}>
        <SidebarContent />
      </Suspense>
    </aside>
  );
}

/** Phone only: a slim top bar whose menu button slides the same sidebar in from the left. */
export function MobileTopBar() {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border bg-sidebar px-2 md:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger
          render={
            <button
              type="button"
              aria-label="Open menu"
              className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent"
            />
          }
        >
          <Menu className="size-4" />
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-[264px] gap-0 border-sidebar-border bg-sidebar text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          {/* Any link tap navigates, so close the panel with it. */}
          <div
            className="flex min-h-0 flex-1 flex-col"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("a")) setOpen(false);
            }}
          >
            <Suspense fallback={<SidebarSkeleton />}>
              <SidebarContent inSheet />
            </Suspense>
          </div>
        </SheetContent>
      </Sheet>
      <span className="text-[14px] font-semibold tracking-[-0.015em] text-foreground">Frontpage</span>
    </div>
  );
}

function SidebarContent({ inSheet = false }: { inSheet?: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const { cards, labels } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const caseId = resolveCaseId(params.get("case"));
  const activeLabelId = pathname === "/inbox" ? params.get("label") : null;
  const activeView = pathname === "/inbox" && !activeLabelId ? getView(params.get("view")).key : null;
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
        {/* The desktop sidebar stays mounted (hidden) and owns the search menu and its ⌘K shortcut. */}
        {!inSheet && (
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="flex h-7 items-center gap-2 rounded-md border border-sidebar-border bg-background/40 px-2 text-[12px] text-muted-foreground outline-none transition-colors duration-100 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring active:bg-sidebar-accent"
        >
          <Search className="size-3.5" />
          <span>Search</span>
        </button>
        )}
      </div>

      <nav aria-label="Views" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-2 py-2">
        <div className="flex flex-col gap-px">
          <SectionLabel>Inbox</SectionLabel>
          {VIEWS.filter((v) => !v.hidden).map((v) => {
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
                    "ml-auto text-[11.5px] tabular-nums",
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
          <SectionLabel
            action={
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                aria-label="Create label"
                title="Create label"
                className="rounded-sm p-0.5 text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring"
              >
                <Plus className="size-3.5" />
              </button>
            }
          >
            Labels
          </SectionLabel>
          {labels.map((l) => {
            const count = caseCards.filter((c) => needsDoctor(c) && (c.labels ?? []).includes(l.label_id)).length;
            const active = activeLabelId === l.label_id;
            return (
              <Link
                key={l.label_id}
                href={inboxHref({ label: l.label_id, caseId })}
                aria-current={active ? "page" : undefined}
                className={cn(rowBase, active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent")}
              >
                <span className="flex size-3.5 shrink-0 items-center justify-center">
                  <LabelDot color={l.color} />
                </span>
                <span className="truncate" title={l.name}>
                  {l.name}
                </span>
                {count > 0 && <span className="ml-auto text-[11.5px] text-muted-foreground tabular-nums">{count}</span>}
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
                className={cn(
                  rowBase,
                  "text-[12.5px] text-muted-foreground",
                  active && "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent",
                )}
              >
                <p.icon className={cn("size-3.5 shrink-0", active ? "text-foreground" : "text-muted-foreground")} strokeWidth={1.75} />
                <span>{p.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <AgentStatus caseId={caseId} />
      {!inSheet && <CommandMenu open={menuOpen} onOpenChange={setMenuOpen} />}
      <CreateLabelDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}

function SectionLabel({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center px-2 pt-1 pb-1 text-[11.5px] font-medium text-muted-foreground">
      <span>{children}</span>
      {action && <span className="ml-auto">{action}</span>}
    </div>
  );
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
  const now = useNow();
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
        {running
          ? `Agent reading, ${run.cards} cards so far`
          : `${failed ? "Last run failed" : "Agent idle"} · last run ${timeAgo(run.finished_at ?? run.started_at, now)}`}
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
