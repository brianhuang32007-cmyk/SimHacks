import { useState, type ReactElement, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, ChevronDown, ChevronLeft, ChevronUp, CircleSlash, FileSearch, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DocumentViewer } from "@/components/document/document-viewer";
import { AgentTrace } from "@/components/trace/agent-trace";
import { getDocument, getPatient, getRun } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { ApprovalCard, CheckResult, Label } from "@/lib/types";
import { StatusDot, UrgencyGlyph } from "./glyphs";
import { LabelChip, LabelDot, LabelPicker } from "./label-menu";
import { STATUS_LABEL, URGENCY_LABEL, dueText, needsDoctor, plainDates } from "./model";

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
  labelOpen: boolean;
  onLabelOpenChange: (open: boolean) => void;
  onApprove: () => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (edits: CardEdits, note: string) => void;
  onReject: () => void;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  /** The label view the doctor is in, shown in the header instead of the status. */
  contextLabel?: Label | null;
  /** Phone only: return to the list. */
  onBack?: () => void;
}

/** Rule effects are stored as "R3: Skip ..."; a doctor should only read the sentence. */
function ruleSentence(effect: string): string {
  return effect.replace(/^[A-Z]\d+:\s*/, "");
}

const SECTION_NAME: Record<string, string> = {
  FINDINGS: "Findings",
  IMPRESSION: "the summary",
  "CLINICAL HISTORY": "Clinical history",
  COMPARISON: "Comparison",
  TECHNIQUE: "Technique",
};

function sectionName(section: string): string {
  return SECTION_NAME[section] ?? section.charAt(0) + section.slice(1).toLowerCase();
}

export function DetailPane(props: DetailPaneProps) {
  const { card, editing } = props;
  const reduce = useReducedMotion();
  const { labels, toggleCardLabel } = useStore();
  const [activeItemId, setActiveItemId] = useState<string | null>(card.items[0]?.id ?? null);
  const patient = getPatient(card.patient_id);
  const doc = getDocument(card.doc_id);
  const run = getRun(card.run_id);
  const open = needsDoctor(card);
  const applied = (card.labels ?? []).map((id) => labels.find((l) => l.label_id === id)).filter((l): l is Label => !!l);
  const name = patient?.name ?? card.patient_label.split(",")[0];

  return (
    <section aria-label={`Card for ${card.patient_label}`} className="flex h-full min-w-0 flex-col bg-background">
      <PaneHeader {...props} />

      <motion.div
        key={card.card_id}
        initial={reduce ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="mx-auto flex max-w-[720px] flex-col gap-6 px-6 pt-6 pb-12">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
              <UrgencyGlyph urgency={card.urgency} />
              <span className="font-medium text-foreground">{name}</span>
              {patient && (
                <>
                  <Dot />
                  <span>{patient.age}</span>
                  <Dot />
                  <span>{patient.sex === "F" ? "Female" : "Male"}</span>
                  <Dot />
                  <span>{patient.smoker ? "Smoker" : "Non-smoker"}</span>
                  <Dot />
                  <span>Primary doctor {patient.pcp}</span>
                </>
              )}
            </div>
            <p className="text-[18px] leading-[1.5] font-medium tracking-[-0.01em] text-pretty text-foreground">
              {plainDates(card.summary)}
            </p>
            {applied.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {applied.map((l) => (
                  <LabelChip key={l.label_id} label={l} onRemove={() => toggleCardLabel(card.card_id, l.label_id)} />
                ))}
              </div>
            )}
          </div>

          <StatusNotice card={card} />

          {editing ? (
            <EditForm card={card} onCancel={props.onCancelEdit} onSave={props.onSaveEdit} />
          ) : (
            <>
              <NextStep card={card} />
              <Message card={card} />
              {card.rules_applied.length > 0 && (
                <ul className="flex flex-col gap-1 text-[12.5px] leading-relaxed text-muted-foreground">
                  {card.rules_applied.map((r) => (
                    <li key={r.rule_id}>
                      <span className="text-foreground/85">Learned from your edits:</span> {ruleSentence(r.effect)}
                    </li>
                  ))}
                </ul>
              )}
              <ActionBar
                cardId={card.card_id}
                open={open}
                labelOpen={props.labelOpen}
                onLabelOpenChange={props.onLabelOpenChange}
                onApprove={props.onApprove}
                onEdit={props.onStartEdit}
                onReject={props.onReject}
              />
            </>
          )}

          <Tabs defaultValue="report" className="mt-2 gap-3">
            <TabsList variant="line" className="h-8 w-full justify-start rounded-none border-b border-border px-0">
              <TabsTrigger value="report" className="flex-none px-2 text-[12.5px]">
                Report
              </TabsTrigger>
              <TabsTrigger value="checked" className="flex-none px-2 text-[12.5px]">
                How it was checked
              </TabsTrigger>
            </TabsList>
            <TabsContent value="report">
              {doc ? (
                <DocumentViewer doc={doc} items={card.items} activeItemId={activeItemId} onSelectItem={setActiveItemId} />
              ) : (
                <div className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-[12.5px] text-muted-foreground">
                  <FileSearch className="size-4" strokeWidth={1.5} />
                  The report is not loaded yet.
                </div>
              )}
            </TabsContent>
            <TabsContent value="checked">
              <AgentTrace card={card} run={run} />
            </TabsContent>
          </Tabs>
        </div>
      </motion.div>
    </section>
  );
}

function PaneHeader({ card, position, onClose, onPrev, onNext, contextLabel, onBack }: DetailPaneProps) {
  const decided = !needsDoctor(card);
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4 text-[12.5px]">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="-ml-1.5 mr-1 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12.5px] text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring active:bg-accent"
        >
          <ChevronLeft className="size-4" />
          Back
        </button>
      )}
      {contextLabel ? (
        <>
          <LabelDot color={contextLabel.color} />
          <span className="truncate text-foreground">{contextLabel.name}</span>
          {decided && <span className="shrink-0 text-muted-foreground">· {STATUS_LABEL[card.status]}</span>}
        </>
      ) : (
        <>
          <StatusDot status={card.status} />
          <span className="text-foreground">{STATUS_LABEL[card.status]}</span>
        </>
      )}
      {card.urgency !== "routine" && (
        <span className={cn("text-[12px]", card.urgency === "urgent" ? "text-urgent" : "text-soon")}>
          · {URGENCY_LABEL[card.urgency]}
        </span>
      )}
      <div className="ml-auto flex items-center gap-0.5">
        {position.index >= 0 && (
          <span className="mr-1.5 text-[12px] text-muted-foreground tabular-nums">
            {position.index + 1} of {position.total}
          </span>
        )}
        <IconAction label="Previous" keys={["k"]} onClick={onPrev}>
          <ChevronUp />
        </IconAction>
        <IconAction label="Next" keys={["j"]} onClick={onNext}>
          <ChevronDown />
        </IconAction>
        {!onBack && (
          <IconAction label="Close" keys={["Esc"]} onClick={onClose}>
            <X />
          </IconAction>
        )}
      </div>
    </header>
  );
}

function Hint({ label, keys }: { label: string; keys: string[] }) {
  return (
    <>
      {label}
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
    </>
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
        <Hint label={label} keys={keys} />
      </TooltipContent>
    </Tooltip>
  );
}

function WithTip({ tip, keys, children }: { tip: string; keys: string[]; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent side="bottom">
        <Hint label={tip} keys={keys} />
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
  return <h2 className="text-[12px] font-medium text-muted-foreground">{children}</h2>;
}

const CHECK_PLAIN: Record<CheckResult["name"], string> = {
  quote_in_document: "The finding could not be matched word for word in the report.",
  due_date_math: "The due date could not be confirmed.",
  existing_order_lookup: "Frontpage could not confirm whether this is already scheduled.",
  summary_length: "The summary came out too long.",
  email_safe_wording: "The message to the patient may need softer wording.",
  rule_ids_exist: "A change could not be traced to something it learned from your edits.",
  timing_change_has_rule: "The timing differs from the report without a reason on file.",
};

function StatusNotice({ card }: { card: ApprovalCard }) {
  if (card.status === "needs_review") {
    // A check counts as failed only if no later attempt of the same check passed.
    const failed = card.checks.filter(
      (c) => !c.pass && !card.checks.some((o) => o.name === c.name && o.pass && o.attempt > c.attempt),
    );
    const reasons = [...new Set(failed.map((c) => CHECK_PLAIN[c.name]))];
    return (
      <Notice icon={<AlertTriangle className="size-4 text-soon" />} title="Read carefully before approving">
        {reasons.length > 0
          ? reasons.join(" ")
          : "The second check could not confirm everything. Look at the report before you approve."}
      </Notice>
    );
  }
  if (card.status === "already_done") {
    const done = card.items.filter((i) => i.already_done);
    return (
      <Notice icon={<CircleSlash className="size-4 text-muted-foreground" />} title="Already scheduled. Nothing new to send.">
        {done.length > 0 ? done.map((i) => i.action).join(", ") : "A matching order is already on file."}
      </Notice>
    );
  }
  if (card.status === "approved" || card.status === "edited" || card.status === "rejected") {
    const rejected = card.status === "rejected";
    return (
      <Notice
        icon={rejected ? <X className="size-4 text-muted-foreground" /> : <Check className="size-4 text-ok" />}
        title={
          rejected
            ? "Marked not needed. Nothing was sent."
            : card.status === "edited"
              ? "Approved with your edits. The order and message are ready to send."
              : "Approved. The order and message are ready to send."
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
    <div className="flex gap-3 rounded-lg border border-border bg-muted/30 px-3.5 py-3 text-[13px] leading-relaxed">
      <span className="mt-0.5">{icon}</span>
      <div className="min-w-0 text-muted-foreground">
        <div className="font-medium text-foreground">{title}</div>
        {children && <div className="mt-0.5">{children}</div>}
      </div>
    </div>
  );
}

/** One block for the follow-up, the order and the booking: what to do, by when, and where it was found. */
function NextStep({ card }: { card: ApprovalCard }) {
  const [showOrder, setShowOrder] = useState(false);
  const items = card.items.filter((i) => !i.already_done);
  const shown = items.length > 0 ? items : card.items;
  const hasOrder = !!(card.order_draft || card.booking);

  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Next step</SectionLabel>
      <div className="rounded-lg border border-border px-4 py-3.5">
        <ul className="flex flex-col gap-3">
          {shown.map((item) => {
            const due = dueText(item.due_from, item.due_to);
            return (
              <li key={item.id} className="flex flex-col gap-1">
                <p className="text-[15px] leading-snug font-medium text-foreground">
                  {item.action}
                  {due && <span className="text-foreground/80"> {due}</span>}
                </p>
                <p className={cn("text-[12.5px]", item.in_impression ? "text-muted-foreground" : "text-buried")}>
                  {item.in_impression
                    ? "Also in the report's summary"
                    : `Found in ${sectionName(item.section)}, not in the summary`}
                </p>
              </li>
            );
          })}
        </ul>
        {hasOrder && (
          <>
            <button
              type="button"
              onClick={() => setShowOrder((v) => !v)}
              aria-expanded={showOrder}
              className="mt-3 inline-flex items-center gap-1 rounded-sm text-[12.5px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronDown className={cn("size-3.5 transition-transform duration-150", showOrder && "rotate-180")} />
              {showOrder ? "Hide order and booking" : "Show order and booking"}
            </button>
            {showOrder && (
              <dl className="mt-2 grid grid-cols-[72px_1fr] gap-x-3 gap-y-1.5 text-[12.5px] leading-relaxed">
                {card.order_draft && (
                  <>
                    <dt className="text-muted-foreground">Order</dt>
                    <dd className="text-foreground/90">{plainDates(card.order_draft)}</dd>
                  </>
                )}
                {card.booking && (
                  <>
                    <dt className="text-muted-foreground">Booking</dt>
                    <dd className="text-foreground/90">{plainDates(card.booking)}</dd>
                  </>
                )}
              </dl>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** First line after the greeting, so the collapsed preview says something useful. */
function firstLine(body: string): string {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  const start = /^(hello|hi|dear)\b/i.test(lines[0] ?? "") ? 1 : 0;
  return lines[start] ?? "";
}

function Message({ card }: { card: ApprovalCard }) {
  const [expanded, setExpanded] = useState(false);
  if (!card.email_subject && !card.email_body) return null;
  return (
    <div className="flex flex-col gap-2">
      <SectionLabel>Message to patient</SectionLabel>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex flex-col gap-1 rounded-lg border border-border px-4 py-3 text-left outline-none transition-colors duration-100 hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex w-full items-center gap-2">
          <span className="min-w-0 flex-1 text-[13.5px] font-medium text-foreground">{card.email_subject}</span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-150", expanded && "rotate-180")}
          />
        </span>
        {expanded ? (
          <span className="mt-1 text-[13px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {plainDates(card.email_body)}
          </span>
        ) : (
          <span className="truncate text-[13px] text-muted-foreground">{plainDates(firstLine(card.email_body))}</span>
        )}
      </button>
    </div>
  );
}

function ActionBar({
  cardId,
  open,
  labelOpen,
  onLabelOpenChange,
  onApprove,
  onEdit,
  onReject,
}: {
  cardId: string;
  open: boolean;
  labelOpen: boolean;
  onLabelOpenChange: (open: boolean) => void;
  onApprove: () => void;
  onEdit: () => void;
  onReject: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {open && (
        <>
          <WithTip tip="Approve" keys={["a"]}>
            <Button onClick={onApprove} className="px-4 active:scale-[0.98]">
              Approve
            </Button>
          </WithTip>
          <WithTip tip="Edit" keys={["e"]}>
            <Button variant="outline" onClick={onEdit} className="active:scale-[0.98]">
              Edit
            </Button>
          </WithTip>
        </>
      )}
      <LabelPicker
        cardId={cardId}
        open={labelOpen}
        onOpenChange={onLabelOpenChange}
        trigger={
          <Button variant="outline" className="gap-1.5 active:scale-[0.98]" aria-label="Label">
            <Tag className="size-3.5" />
            Label
          </Button>
        }
      />
      {open && (
        <WithTip tip="Not needed" keys={["r"]}>
          <Button variant="ghost" onClick={onReject} className="text-muted-foreground active:scale-[0.98]">
            Not needed
          </Button>
        </WithTip>
      )}
      {open && <span className="ml-auto text-[12px] text-muted-foreground">Nothing is sent until you approve</span>}
    </div>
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
    "w-full rounded-md border border-input bg-transparent px-2.5 py-1.5 text-[13px] text-foreground outline-none transition-[border-color,box-shadow] duration-150 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";

  return (
    <form
      className="flex flex-col gap-3"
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
      <SectionLabel>Edit before approving</SectionLabel>
      <Field label="Order">
        <Textarea aria-label="Order" value={edits.order_draft} onChange={set("order_draft")} rows={2} autoFocus className={cn(field, "min-h-0")} />
      </Field>
      <Field label="Booking">
        <input aria-label="Booking" value={edits.booking} onChange={set("booking")} className={cn(field, "h-8")} />
      </Field>
      <Field label="Message subject">
        <input aria-label="Message subject" value={edits.email_subject} onChange={set("email_subject")} className={cn(field, "h-8")} />
      </Field>
      <Field label="Message">
        <Textarea aria-label="Message" value={edits.email_body} onChange={set("email_body")} rows={7} className={cn(field, "min-h-0 leading-relaxed")} />
      </Field>
      <Field label="What should Frontpage do differently next time?">
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="For example: for current smokers, book the repeat CT at 3 to 6 months."
          className={cn(field, "min-h-0")}
        />
        <span className="text-[12px] text-muted-foreground">Optional. Frontpage will remember this for future reports.</span>
      </Field>
      <div className="mt-1 flex items-center gap-2">
        <WithTip tip="Save and approve" keys={["⌘", "↵"]}>
          <Button type="submit" className="active:scale-[0.98]">
            Save and approve
          </Button>
        </WithTip>
        <WithTip tip="Cancel" keys={["Esc"]}>
          <Button type="button" variant="ghost" onClick={onCancel} className="text-muted-foreground">
            Cancel
          </Button>
        </WithTip>
      </div>
    </form>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12.5px] font-medium text-foreground/90">{label}</span>
      {children}
    </label>
  );
}
