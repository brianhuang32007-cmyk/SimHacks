// Client-only: rendered by the sidebar, a client component.
import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, BookOpen, CircleCheck, FileText, Inbox, Layers, LayoutDashboard, Tag } from "lucide-react";
import {
  CommandDialog,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { ApprovalCard } from "@/lib/types";
import { requestApprove, requestLabel, useInboxSelection } from "@/components/inbox/bridge";
import { UrgencyGlyph } from "@/components/inbox/glyphs";
import { LabelDot } from "@/components/inbox/label-menu";
import { VIEWS, getView, inboxHref, needsDoctor, resolveCaseId, sortCards, type ViewKey } from "@/components/inbox/model";

/** The view a card lives in, so a jump lands on a list that contains it. */
function viewForCard(card: ApprovalCard, current: ViewKey): ViewKey {
  if (getView(current).match(card)) return current;
  if (card.status === "needs_review") return "review";
  if (card.status === "already_done") return "ordered";
  if (card.status === "waiting") return "needs";
  return "done";
}

export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { cards, labels } = useStore();
  const selectedId = useInboxSelection();

  const caseId = resolveCaseId(params.get("case"));
  const currentView = getView(params.get("view")).key;
  const onInbox = pathname === "/inbox";
  const caseCards = sortCards(cards.filter((c) => c.case_id === caseId));
  const selected = onInbox ? cards.find((c) => c.card_id === selectedId) : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const run = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command menu"
      description="Go to a list, a label, a page or a patient"
      className="sm:max-w-[560px]"
    >
      <Command loop>
        <CommandInput placeholder="Type a command or a patient name" className="text-[13px]" />
        <CommandList className="max-h-[min(420px,60vh)]">
          <CommandEmpty className="py-8 text-[12px] text-muted-foreground">No matching command or patient.</CommandEmpty>

          {selected && (
            <CommandGroup heading={selected.patient_label}>
              {needsDoctor(selected) && (
                <CommandItem
                  value={`approve ${selected.patient_label}`}
                  keywords={["approve", "sign", "send"]}
                  onSelect={() => run(requestApprove)}
                >
                  <CircleCheck />
                  <span>Approve</span>
                  <CommandShortcut className="tracking-normal">a</CommandShortcut>
                </CommandItem>
              )}
              <CommandItem
                value={`add label ${selected.patient_label}`}
                keywords={["label", "tag"]}
                onSelect={() => run(requestLabel)}
              >
                <Tag />
                <span>Add label...</span>
                <CommandShortcut className="tracking-normal">l</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          )}

          <CommandGroup heading="Lists">
            {VIEWS.filter((v) => !v.hidden).map((v) => {
              const count = caseCards.filter(v.match).length;
              return (
                <CommandItem
                  key={v.key}
                  value={`view ${v.label}`}
                  onSelect={() => run(() => router.push(inboxHref({ view: v.key, caseId })))}
                >
                  <Inbox />
                  <span>{v.label}</span>
                  <CommandShortcut className="tracking-normal tabular-nums">{count}</CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>

          {labels.length > 0 && (
            <CommandGroup heading="Labels">
              {labels.map((l) => (
                <CommandItem
                  key={l.label_id}
                  value={`go to label ${l.name} ${l.label_id}`}
                  onSelect={() => run(() => router.push(inboxHref({ label: l.label_id, caseId })))}
                >
                  <span className="flex size-4 items-center justify-center">
                    <LabelDot color={l.color} />
                  </span>
                  <span>Go to label {l.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          <CommandGroup heading="Go to">
            {[
              { href: "/overview", label: "Overview", icon: LayoutDashboard },
              { href: "/runs", label: "Agent runs", icon: Activity },
              { href: "/rules", label: "What it learned", icon: BookOpen },
              { href: "/documents", label: "All reports", icon: FileText },
            ].map((p) => (
              <CommandItem key={p.href} value={`go ${p.label}`} onSelect={() => run(() => router.push(p.href))}>
                <p.icon />
                <span>{p.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          <CommandGroup heading="Switch case">
            {getCases().map((c) => (
              <CommandItem
                key={c.case_id}
                value={`case ${c.label} ${c.case_id}`}
                data-checked={c.case_id === caseId ? "true" : undefined}
                onSelect={() => run(() => router.push(inboxHref({ view: onInbox ? currentView : "needs", caseId: c.case_id })))}
              >
                <Layers />
                <span className="shrink-0">{c.label}</span>
                <span className="min-w-0 truncate text-muted-foreground">{c.description}</span>
              </CommandItem>
            ))}
          </CommandGroup>

          {caseCards.length > 0 && (
            <>
              <CommandSeparator />
              <CommandGroup heading="Patients">
                {caseCards.map((c) => (
                  <CommandItem
                    key={c.card_id}
                    value={`${c.patient_label} ${c.card_id}`}
                    keywords={c.items.map((i) => i.action)}
                    onSelect={() =>
                      run(() =>
                        router.push(inboxHref({ view: viewForCard(c, currentView), caseId, card: c.card_id })),
                      )
                    }
                  >
                    <UrgencyGlyph urgency={c.urgency} className="size-3.5" />
                    <span className="shrink-0">{c.patient_label}</span>
                    <span className="min-w-0 truncate text-muted-foreground">{c.items[0]?.action ?? c.summary}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
        <div className="flex h-8 items-center gap-3 border-t border-border px-3 text-[11px] text-muted-foreground">
          <span>↑↓ move · ↵ select · Esc close</span>
        </div>
      </Command>
    </CommandDialog>
  );
}
