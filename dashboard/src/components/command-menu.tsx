// Client-only: rendered by the sidebar, a client component.
import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Activity, BookOpen, CircleCheck, FileText, Inbox, Layers } from "lucide-react";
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
import { requestApprove, useInboxSelection } from "@/components/inbox/bridge";
import { UrgencyGlyph } from "@/components/inbox/glyphs";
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
  const { cards } = useStore();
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
      description="Go to a view, a page, a case or a patient's card"
      className="sm:max-w-[560px]"
    >
      <Command loop>
        <CommandInput placeholder="Type a command or a patient name" className="text-[13px]" />
        <CommandList className="max-h-[min(420px,60vh)]">
          <CommandEmpty className="py-8 text-[12px] text-muted-foreground">No matching command or patient.</CommandEmpty>

          {selected && needsDoctor(selected) && (
            <CommandGroup heading="Selected card">
              <CommandItem
                value={`approve ${selected.patient_label}`}
                keywords={["approve", "sign", "send"]}
                onSelect={() => run(requestApprove)}
              >
                <CircleCheck />
                <span>
                  Approve and sign <span className="text-muted-foreground">{selected.patient_label}</span>
                </span>
                <CommandShortcut className="font-mono tracking-normal">⌘↵</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          )}

          <CommandGroup heading="Views">
            {VIEWS.map((v) => {
              const count = caseCards.filter(v.match).length;
              return (
                <CommandItem
                  key={v.key}
                  value={`view ${v.label}`}
                  onSelect={() => run(() => router.push(inboxHref({ view: v.key, caseId })))}
                >
                  <Inbox />
                  <span>{v.label}</span>
                  <CommandShortcut className="font-mono tracking-normal tabular-nums">{count}</CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>

          <CommandGroup heading="Go to">
            {[
              { href: "/runs", label: "Runs", icon: Activity },
              { href: "/rules", label: "Rulebook", icon: BookOpen },
              { href: "/documents", label: "Documents", icon: FileText },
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
                    <CommandShortcut className="font-mono tracking-normal">{c.card_id}</CommandShortcut>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}
        </CommandList>
        <div className="flex h-8 items-center gap-3 border-t border-border px-3 text-[11px] text-muted-foreground">
          <span>↑↓ move</span>
          <span>↵ select</span>
          <span className="ml-auto">Esc close</span>
        </div>
      </Command>
    </CommandDialog>
  );
}
