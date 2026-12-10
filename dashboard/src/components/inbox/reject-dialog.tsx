import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { ApprovalCard } from "@/lib/types";

export function RejectDialog({
  card,
  onOpenChange,
  onConfirm,
}: {
  card: ApprovalCard | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => void;
}) {
  return (
    <Dialog open={card !== null} onOpenChange={onOpenChange}>
      <DialogContent className="gap-3 sm:max-w-md" showCloseButton={false}>
        {/* Keyed so the reason resets for each card. */}
        {card && <RejectForm key={card.card_id} card={card} onCancel={() => onOpenChange(false)} onConfirm={onConfirm} />}
      </DialogContent>
    </Dialog>
  );
}

function RejectForm({
  card,
  onCancel,
  onConfirm,
}: {
  card: ApprovalCard;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const ready = reason.trim().length > 0;
  const submit = () => {
    if (ready) onConfirm(reason.trim());
  };

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <DialogHeader className="gap-1">
        <DialogTitle className="text-[15px]">Why is this not needed?</DialogTitle>
        <DialogDescription className="text-[12.5px] leading-relaxed">
          Nothing will be sent for {card.patient_label}. One sentence is enough. Frontpage will remember it for future
          reports.
        </DialogDescription>
      </DialogHeader>
      <Textarea
        autoFocus
        aria-label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        rows={3}
        placeholder="For example: a 4 mm nodule in a non-smoker needs no follow-up."
        className="min-h-0 text-[12.5px]"
      />
      <DialogFooter className="gap-2">
        <Button type="button" variant="ghost" onClick={onCancel} className="text-muted-foreground">
          Cancel
        </Button>
        <Button type="submit" disabled={!ready} title="Not needed (⌘↵)">
          Not needed
        </Button>
      </DialogFooter>
    </form>
  );
}
