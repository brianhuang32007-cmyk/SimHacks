// Gmail-style labels: the picker popover, chips, and the small create and manage dialogs.
// Client-only: imported by client components (the inbox and the sidebar).
import { useState, type ReactElement } from "react";
import { Popover } from "@base-ui/react/popover";
import { toast } from "sonner";
import { Check, Plus, Settings2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LABEL_COLORS, LABEL_STYLE } from "@/lib/labels";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Label, LabelColor } from "@/lib/types";

/** The first color no label uses yet, so new labels stay easy to tell apart. */
export function nextLabelColor(labels: Label[]): LabelColor {
  const used = new Set(labels.map((l) => l.color));
  return LABEL_COLORS.find((c) => !used.has(c)) ?? LABEL_COLORS[labels.length % LABEL_COLORS.length];
}

export function LabelDot({ color, className }: { color: LabelColor; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", LABEL_STYLE[color].dot, className)} />;
}

export function LabelChip({ label, onRemove, compact }: { label: Label; onRemove?: () => void; compact?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-[5px] font-medium whitespace-nowrap ring-1 ring-inset",
        compact ? "h-[18px] max-w-[110px] px-1.5 text-[11px]" : "h-[22px] px-2 text-[12px]",
        LABEL_STYLE[label.color].chip,
      )}
    >
      <span className="truncate">{label.name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove label ${label.name}`}
          className="-mr-1 rounded-sm p-0.5 opacity-70 outline-none hover:opacity-100 focus-visible:ring-1 focus-visible:ring-current"
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

/** Compact chips for list rows: at most two, then "+N". */
export function RowLabelChips({ ids }: { ids: string[] | undefined }) {
  const { labels } = useStore();
  const applied = (ids ?? []).map((id) => labels.find((l) => l.label_id === id)).filter((l): l is Label => !!l);
  if (applied.length === 0) return null;
  const names = applied.map((a) => a.name).join(", ");
  return (
    <span className="flex shrink-0 items-center gap-1" title={names}>
      {/* Wide list: the first label as a chip plus a count, like Gmail. Narrow list: color dots only. */}
      <span className="hidden items-center gap-1 @[44rem]:flex">
        <span className="max-w-[8.5rem] overflow-hidden">
          <LabelChip label={applied[0]} compact />
        </span>
        {applied.length > 1 && <span className="text-[11px] text-muted-foreground">+{applied.length - 1}</span>}
      </span>
      <span className="flex items-center gap-1 @[44rem]:hidden" aria-label={names}>
        {applied.map((l) => (
          <LabelDot key={l.label_id} color={l.color} />
        ))}
      </span>
    </span>
  );
}

export function LabelPicker({
  cardId,
  open,
  onOpenChange,
  trigger,
}: {
  cardId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactElement;
}) {
  const { cards, labels, toggleCardLabel, createLabel } = useStore();
  const [query, setQuery] = useState("");
  const [manageOpen, setManageOpen] = useState(false);
  const applied = new Set(cards.find((c) => c.card_id === cardId)?.labels ?? []);
  const q = query.trim();
  const shown = labels.filter((l) => l.name.toLowerCase().includes(q.toLowerCase()));
  // "Create" only when the search matches nothing, so Enter never makes a near-duplicate.
  const canCreate = q.length > 0 && shown.length === 0;

  const create = () => {
    if (!canCreate) return;
    const label = createLabel(q, nextLabelColor(labels));
    toggleCardLabel(cardId, label.label_id);
    setQuery("");
  };

  return (
    <>
      <Popover.Root
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          if (!next) setQuery("");
        }}
      >
        <Popover.Trigger render={trigger} />
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="start" sideOffset={6} className="z-50">
            <Popover.Popup
              aria-label="Labels"
              className="w-64 origin-(--transform-origin) rounded-lg border border-border bg-popover text-popover-foreground shadow-md outline-none transition-[opacity,transform] duration-150 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0"
            >
              <div className="border-b border-border p-1.5">
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (q && shown.length > 0) toggleCardLabel(cardId, shown[0].label_id);
                      else create();
                    }
                  }}
                  placeholder="Find or create a label"
                  aria-label="Find or create a label"
                  className="h-7 w-full rounded-md bg-transparent px-2 text-[13px] outline-none placeholder:text-muted-foreground/70"
                />
              </div>
              <ul className="max-h-64 overflow-y-auto p-1">
                {shown.map((l) => {
                  const on = applied.has(l.label_id);
                  return (
                    <li key={l.label_id}>
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={on}
                        onClick={() => toggleCardLabel(cardId, l.label_id)}
                        className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] outline-none hover:bg-accent focus-visible:bg-accent"
                      >
                        <span
                          className={cn(
                            "flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                            on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                          )}
                        >
                          {on && <Check className="size-3" strokeWidth={2.5} />}
                        </span>
                        <LabelDot color={l.color} />
                        <span className="truncate">{l.name}</span>
                      </button>
                    </li>
                  );
                })}
                {canCreate && (
                  <li>
                    <button
                      type="button"
                      onClick={create}
                      className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] outline-none hover:bg-accent focus-visible:bg-accent"
                    >
                      <Plus className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        Create label <span className="text-foreground">“{q}”</span>
                      </span>
                    </button>
                  </li>
                )}
              </ul>
              <div className="border-t border-border p-1">
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    setManageOpen(true);
                  }}
                  className="flex h-8 w-full items-center gap-2.5 rounded-md px-2 text-left text-[13px] text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:bg-accent"
                >
                  <Settings2 className="size-4 shrink-0" />
                  Manage labels
                </button>
              </div>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <ManageLabelsDialog open={manageOpen} onOpenChange={setManageOpen} />
    </>
  );
}

export function ManageLabelsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { cards, labels, renameLabel, deleteLabel, restoreLabel } = useStore();
  const [dupeId, setDupeId] = useState<string | null>(null);

  const remove = (label: Label) => {
    // Snapshot first: deleting strips the label from every card.
    const cardIds = cards.filter((c) => (c.labels ?? []).includes(label.label_id)).map((c) => c.card_id);
    const index = labels.findIndex((l) => l.label_id === label.label_id);
    deleteLabel(label.label_id);
    toast("Label deleted", {
      action: {
        label: "Undo",
        onClick: () => {
          restoreLabel(label, index, cardIds);
        },
      },
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setDupeId(null);
      }}
    >
      <DialogContent className="gap-3 sm:max-w-sm">
        <DialogHeader className="gap-1">
          <DialogTitle className="text-[14px]">Manage labels</DialogTitle>
          <DialogDescription className="text-[12px]">Rename a label, or remove it from every card.</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-1">
          {labels.map((l) => (
            <li key={l.label_id} className="flex flex-col">
              <div className="flex items-center gap-2">
                <LabelDot color={l.color} className="ml-1" />
                <input
                  defaultValue={l.name}
                  aria-label={`Name of ${l.name}`}
                  aria-invalid={dupeId === l.label_id}
                  onChange={(e) => {
                    const name = e.target.value.trim().toLowerCase();
                    const taken = labels.some((o) => o.label_id !== l.label_id && o.name.toLowerCase() === name);
                    setDupeId(taken ? l.label_id : dupeId === l.label_id ? null : dupeId);
                  }}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    const taken = labels.some(
                      (o) => o.label_id !== l.label_id && o.name.toLowerCase() === name.toLowerCase(),
                    );
                    if (name && name !== l.name && !taken) renameLabel(l.label_id, name);
                    else e.target.value = l.name;
                    if (dupeId === l.label_id) setDupeId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="h-8 min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 text-[13px] outline-none hover:border-border focus-visible:border-ring aria-invalid:border-destructive/60"
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Delete ${l.name}`}
                  onClick={() => remove(l)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <Trash2 />
                </Button>
              </div>
              {dupeId === l.label_id && (
                <p role="alert" className="mt-0.5 ml-6 text-[12px] text-muted-foreground">
                  A label with this name already exists.
                </p>
              )}
            </li>
          ))}
          {labels.length === 0 && <li className="px-1 py-2 text-[12px] text-muted-foreground">No labels yet.</li>}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CreateLabelDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (label: Label) => void;
}) {
  const { labels, createLabel } = useStore();
  const [name, setName] = useState("");
  const taken = labels.some((l) => l.name.toLowerCase() === name.trim().toLowerCase());
  const ready = name.trim().length > 0 && !taken;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setName("");
      }}
    >
      <DialogContent className="gap-3 sm:max-w-sm" showCloseButton={false}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready) return;
            const label = createLabel(name, nextLabelColor(labels));
            setName("");
            onOpenChange(false);
            onCreated?.(label);
          }}
        >
          <DialogHeader className="gap-1">
            <DialogTitle className="text-[14px]">New label</DialogTitle>
          </DialogHeader>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="For example: Call patient"
            aria-label="Label name"
            className="h-8 rounded-md border border-input bg-transparent px-2.5 text-[13px] outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          {taken && <p className="text-[12px] text-muted-foreground">A label with this name already exists.</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground">
              Cancel
            </Button>
            <Button type="submit" disabled={!ready}>
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
