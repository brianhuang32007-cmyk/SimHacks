import { useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, ChevronDown, ChevronUp, CircleSlash, FileSearch, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DocumentViewer } from "@/components/document/document-viewer";
import { AgentTrace } from "@/components/trace/agent-trace";
import { getDocument, getPatient, getRun } from "@/lib/data";
import { cn } from "@/lib/utils";
import type { ActionItem, ApprovalCard } from "@/lib/types";
import { Chip, DocTypeIcon, StatusDot, UrgencyGlyph } from "./glyphs";
import { DOC_TYPE_LABEL, STATUS_LABEL, URGENCY_LABEL, formatDay, formatDueWindow, needsDoctor } from "./model";

export interface CardEdits {
  order_draft: string;
  email_subject: string;
  email_body: string;
  booking: string;
}

interface DetailPaneProps {
  card: ApprovalCard;
  editing: boolean;
  position: { index: number; total: number };
  onApprove: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (edits: CardEdits, note: string) => void;
  onReject: () => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function DetailPane(props: DetailPaneProps) {
  const { card, editing } = props;
  const reduce = useReducedMotion();
  const [activeItemId, setActiveItemId] = useState<string | null>(card.items[0]?.id ?? null);
  const patient = getPatient(card.patient_id);
  const doc = getDocument(card.doc_id);
  const run = getRun(card.run_id);
  const open = needsDoctor(card);

  return (
    <section aria-label={`Card ${card.card_id}`} className="flex h-full min-w-0 flex-col bg-background">
      <PaneHeader {...props} />

      <motion.div
        key={card.card_id}
        initial={reduce ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex max-w-[760px] flex-col gap-6 px-6 pt-5 pb-10">
          {/* Patient and summary */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
              <UrgencyGlyph urgency={card.urgency} />
              <span className="text-[13px] font-medium text-foreground">{card.patient_label}</span>
              {patient && (
                <>
                  <Dot />
                  <span>{patient.sex === "F" ? "Female" : "Male"}</span>
                  {patient.smoker && (
                    <>
                      <Dot />
                      <span>Current smoker</span>
                    </>
                  )}
                  <Dot />
                  <span>PCP {patient.pcp}</span>
                </>
              )}
              <Dot />
              <span className={card.urgency === "urgent" ? "text-urgent" : card.urgency === "soon" ? "text-soon" : undefined}>
                {URGENCY_LABEL[card.urgency]}
              </span>
            </div>
            <p className="text-[17px] leading-[1.45] font-medium tracking-[-0.01em] text-pretty text-foreground">
              {card.summary}
            </p>
            {doc && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted-foreground">
                <DocTypeIcon type={doc.doc_type} />
                <span className="text-foreground/85">{doc.title}</span>
                <Dot />
                <span>{DOC_TYPE_LABEL[doc.doc_type]}</span>
                <Dot />
                <span className="font-mono tabular-nums">{formatDay(doc.doc_date)}</span>
                <Dot />
                <span className="truncate">Ordered for {doc.ordered_for.toLowerCase()}</span>
              </div>
            )}
          </div>

          {card.rules_applied.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {card.rules_applied.map((r) => (
                <li key={r.rule_id} className="flex items-start gap-2 text-[12px]">
                  <Chip tone="rule" className="mt-px">
                    {r.rule_id}
                  </Chip>
                  <span className="text-muted-foreground">
                    <span className="text-foreground/85">Rule applied.</span> {r.effect}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <StatusNotice card={card} />

          {/* Prepared */}
          {editing ? (
            <EditForm card={card} onCancel={props.onCancelEdit} onSave={props.onSaveEdit} />
          ) : (
            <>
              <Prepared card={card} />
              {open && <ActionBar onApprove={props.onApprove} onEdit={props.onStartEdit} onReject={props.onReject} />}
            </>
          )}

          {/* Follow-ups */}
          <div className="flex flex-col gap-2">
            <SectionLabel>
              Follow-ups <span className="font-mono tabular-nums">{card.items.length}</span>
            </SectionLabel>
            <ul className="overflow-hidden rounded-lg border border-border">
              {card.items.map((item) => (
                <FollowUpRow
                  key={item.id}
                  item={item}
                  active={item.id === activeItemId}
                  onSelect={() => setActiveItemId(item.id)}
                />
              ))}
            </ul>
          </div>

          <Tabs defaultValue="document" className="gap-3">
            <TabsList variant="line" className="h-8 border-b border-border w-full justify-start rounded-none px-0">
              <TabsTrigger value="document" className="flex-none px-2 text-[12px]">
                Document
              </TabsTrigger>
              <TabsTrigger value="trace" className="flex-none px-2 text-[12px]">
                Agent trace
              </TabsTrigger>
            </TabsList>
            <TabsContent value="document">
              {doc ? (
                <DocumentViewer doc={doc} items={card.items} activeItemId={activeItemId} onSelectItem={setActiveItemId} />
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-[12px] text-muted-foreground">
                  <FileSearch className="size-4" strokeWidth={1.5} />
                  Source document <span className="font-mono">{card.doc_id}</span> is not loaded yet.
                </div>
              )}
            </TabsContent>
            <TabsContent value="trace">
              <AgentTrace card={card} run={run} />
            </TabsContent>
          </Tabs>
        </div>
      </motion.div>
    </section>
  );
}

function PaneHeader({ card, position, onClose, onPrev, onNext }: DetailPaneProps) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4 text-[12px]">
      <StatusDot status={card.status} />
      <span className="text-foreground">{STATUS_LABEL[card.status]}</span>
      <span className="font-mono text-muted-foreground">{card.card_id}</span>
      <div className="ml-auto flex items-center gap-0.5">
        {position.index >= 0 && (
          <span className="mr-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
            {position.index + 1} / {position.total}
          </span>
        )}
        <IconAction label="Previous card" keys={["k"]} onClick={onPrev}>
          <ChevronUp />
        </IconAction>
        <IconAction label="Next card" keys={["j"]} onClick={onNext}>
          <ChevronDown />
        </IconAction>
        <IconAction label="Close" keys={["Esc"]} onClick={onClose}>
          <X />
        </IconAction>
      </div>
    </header>
  );
}

function IconAction({
  label,
  keys,
  onClick,
  children,
}: {
  label: string;
  keys: string[];
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="ghost" size="icon-xs" aria-label={label} onClick={onClick} className="text-muted-foreground" />}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        {keys.map((k) => (
          <Kbd key={k}>{k}</Kbd>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}

function Dot() {
  return (
    <span aria-hidden className="text-muted-foreground/50">
      ·
    </span>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">{children}</h2>;
}

function StatusNotice({ card }: { card: ApprovalCard }) {
  if (card.status === "needs_review") {
    const failed = card.checks.filter((c) => !c.pass);
    return (
      <Notice icon={<AlertTriangle className="size-3.5 text-soon" />} title="Needs review before it can be sent">
        {failed.length > 0 ? (
          <ul className="mt-1 flex flex-col gap-0.5">
            {failed.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="font-mono text-[11px] text-foreground/80">{c.name}</span> {c.detail}
              </li>
            ))}
          </ul>
        ) : (
          "A check could not confirm this card after a repair attempt. Read the source before approving."
        )}
      </Notice>
    );
  }
  if (card.status === "already_done") {
    const done = card.items.filter((i) => i.already_done);
    return (
      <Notice icon={<CircleSlash className="size-3.5 text-muted-foreground" />} title="Already ordered. Nothing new to send.">
        {done.length > 0
          ? done.map((i) => (
              <div key={i.id}>
                {i.action}
                {i.existing_order_id && <span className="ml-1.5 font-mono text-[11px] text-foreground/80">{i.existing_order_id}</span>}
              </div>
            ))
          : "The agent found a matching order on file, so it did not draft a duplicate."}
      </Notice>
    );
  }
  if (card.status === "approved" || card.status === "edited" || card.status === "rejected") {
    const rejected = card.status === "rejected";
    return (
      <Notice
        icon={rejected ? <X className="size-3.5 text-muted-foreground" /> : <Check className="size-3.5 text-ok" />}
        title={
          rejected
            ? "Rejected. Nothing was sent."
            : card.status === "edited"
              ? "Edited and signed. Order, email and booking sent (demo)."
              : "Approved and signed. Order, email and booking sent (demo)."
        }
      >
        {card.doctor_note ? <>Your note: {card.doctor_note}</> : null}
      </Notice>
    );
  }
  return null;
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex gap-2.5 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-[12px]">
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0 text-muted-foreground">
        <div className="font-medium text-foreground">{title}</div>
        {children && <div className="mt-0.5">{children}</div>}
      </div>
    </div>
  );
}

function Prepared({ card }: { card: ApprovalCard }) {
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Prepared for you</SectionLabel>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
        <Block label="Order">
          <p className="font-mono text-[12px] leading-relaxed text-foreground/90">{card.order_draft || <Missing />}</p>
        </Block>
        <Block label="Patient email">
          <p className="text-[13px] font-medium text-foreground">{card.email_subject || <Missing />}</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {card.email_body || <Missing />}
          </p>
        </Block>
        <Block label="Booking">
          <p className="text-[12.5px] text-foreground/90">{card.booking || <Missing />}</p>
        </Block>
      </div>
    </div>
  );
}

function Missing() {
  return <span className="text-muted-foreground italic">Not drafted</span>;
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-3 px-3.5 py-3">
      <div className="pt-px text-[11px] text-muted-foreground">{label}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function ActionBar({ onApprove, onEdit, onReject }: { onApprove: () => void; onEdit: () => void; onReject: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={onApprove} className="gap-2 pr-1.5 active:scale-[0.98]">
        Approve and sign
        <span className="inline-flex gap-0.5">
          <Kbd className="h-4 min-w-4 bg-primary-foreground/15 text-[10px] text-primary-foreground">⌘</Kbd>
          <Kbd className="h-4 min-w-4 bg-primary-foreground/15 text-[10px] text-primary-foreground">↵</Kbd>
        </span>
      </Button>
      <Button variant="outline" onClick={onEdit} className="gap-2 pr-1.5 active:scale-[0.98]">
        Edit
        <Kbd className="h-4 min-w-4 text-[10px]">E</Kbd>
      </Button>
      <Button variant="ghost" onClick={onReject} className="gap-2 pr-1.5 text-muted-foreground active:scale-[0.98]">
        Reject
        <Kbd className="h-4 min-w-4 text-[10px]">R</Kbd>
      </Button>
      <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <ShieldCheck className="size-3.5" strokeWidth={1.75} />
        Nothing is sent until you sign
      </span>
    </div>
  );
}

function FollowUpRow({ item, active, onSelect }: { item: ActionItem; active: boolean; onSelect: () => void }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cn(
          "flex min-h-9 w-full items-center gap-2.5 px-3 py-1.5 text-left text-[12.5px] outline-none",
          "transition-colors duration-100 ease-out hover:bg-accent/50 focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-inset",
          active && "bg-accent/70 hover:bg-accent/70",
        )}
      >
        <UrgencyGlyph urgency={item.urgency} className="size-3" />
        <span className="min-w-0 flex-1 truncate text-foreground">{item.action}</span>
        {!item.in_impression && (
          <span className="hidden shrink-0 text-[11px] text-buried sm:inline">buried in {item.section}</span>
        )}
        {item.already_done && <Chip tone="muted">Already ordered</Chip>}
        {!item.verified && <Chip tone="soon">Unverified</Chip>}
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {item.found_by === "auditor" ? "Auditor" : item.found_by === "both" ? "Finder + Auditor" : "Finder"}
        </span>
        <span className="w-[150px] shrink-0 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
          {formatDueWindow(item.due_from, item.due_to)}
        </span>
      </button>
    </li>
  );
}

function EditForm({
  card,
  onCancel,
  onSave,
}: {
  card: ApprovalCard;
  onCancel: () => void;
  onSave: (edits: CardEdits, note: string) => void;
}) {
  const [edits, setEdits] = useState<CardEdits>({
    order_draft: card.order_draft,
    email_subject: card.email_subject,
    email_body: card.email_body,
    booking: card.booking,
  });
  const [note, setNote] = useState("");
  const set = (k: keyof CardEdits) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setEdits((prev) => ({ ...prev, [k]: e.target.value }));
  const save = () => onSave(edits, note.trim());

  const field =
    "w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-[12.5px] text-foreground outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          save();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onCancel();
        }
      }}
    >
      <SectionLabel>Editing</SectionLabel>
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-primary/40">
        <Block label="Order">
          <Textarea
            aria-label="Order"
            value={edits.order_draft}
            onChange={set("order_draft")}
            rows={2}
            autoFocus
            className={cn(field, "min-h-0 font-mono text-[12px]")}
          />
        </Block>
        <Block label="Patient email">
          <div className="flex flex-col gap-1.5">
            <input aria-label="Email subject" value={edits.email_subject} onChange={set("email_subject")} className={cn(field, "h-8 font-medium")} />
            <Textarea aria-label="Email body" value={edits.email_body} onChange={set("email_body")} rows={7} className={cn(field, "min-h-0 leading-relaxed")} />
          </div>
        </Block>
        <Block label="Booking">
          <input aria-label="Booking" value={edits.booking} onChange={set("booking")} className={cn(field, "h-8")} />
        </Block>
      </div>

      <label className="mt-2 flex flex-col gap-1.5">
        <span className="text-[12px] font-medium text-foreground">What should the agent do differently?</span>
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="For example: for current smokers, book the repeat CT at 3-6 months."
          className={cn(field, "min-h-0")}
        />
        <span className="text-[11px] text-muted-foreground">Optional. A note becomes a rule in the Rulebook that the next run applies.</span>
      </label>

      <div className="mt-1 flex items-center gap-2">
        <Button type="submit" className="gap-2 pr-1.5 active:scale-[0.98]">
          Save and approve
          <span className="inline-flex gap-0.5">
            <Kbd className="h-4 min-w-4 bg-primary-foreground/15 text-[10px] text-primary-foreground">⌘</Kbd>
            <Kbd className="h-4 min-w-4 bg-primary-foreground/15 text-[10px] text-primary-foreground">↵</Kbd>
          </span>
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} className="gap-2 pr-1.5 text-muted-foreground">
          Cancel
          <Kbd className="h-4 min-w-4 text-[10px]">Esc</Kbd>
        </Button>
      </div>
    </form>
  );
}
