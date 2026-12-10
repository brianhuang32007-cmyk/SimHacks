"use client";

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { getCases } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { ApprovalCard } from "@/lib/types";
import { onApproveRequest, onLabelRequest, publishSelection, useNow } from "./bridge";
import { DetailPane, type CardEdits } from "./detail-pane";
import { InboxList } from "./inbox-list";
import { RejectDialog } from "./reject-dialog";
import {
  getView,
  inboxHref,
  isTypingTarget,
  latestRun,
  matchesQuery,
  modalOpen,
  needsDoctor,
  resolveCaseId,
  ruleFromCard,
  sortCards,
} from "./model";

/** Updates ?card= without a server round trip; Next.js syncs useSearchParams with history.replaceState. */
function writeCardParam(cardId: string | null) {
  const url = new URL(window.location.href);
  if (cardId) url.searchParams.set("card", cardId);
  else url.searchParams.delete("card");
  window.history.replaceState(window.history.state, "", url.pathname + url.search);
}

const WIDE_QUERY = "(min-width: 768px)"; // Tailwind md

/** True at md and up. The server renders the desktop layout; phones switch on hydration. */
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE_QUERY);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
}

export function InboxView() {
  const params = useSearchParams();
  const { cards, rules, labels, setStatus, updateCard, addRule } = useStore();
  const now = useNow();
  const wide = useWide();
  const searchRef = useRef<HTMLInputElement>(null);

  const view = getView(params.get("view"));
  const caseId = resolveCaseId(params.get("case"));
  const caseInfo = getCases().find((c) => c.case_id === caseId);
  const cardParam = params.get("card");
  const labelParam = params.get("label");
  const activeLabel = labels.find((l) => l.label_id === labelParam) ?? null;

  const [query, setQuery] = useState("");
  const [paneOpen, setPaneOpen] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<ApprovalCard | null>(null);
  const [labelOpen, setLabelOpen] = useState(false);

  // A jump from the command menu (new ?card=) reopens the pane: adjust state while rendering.
  const [lastCardParam, setLastCardParam] = useState(cardParam);
  if (cardParam !== lastCardParam) {
    setLastCardParam(cardParam);
    if (cardParam) setPaneOpen(true);
  }

  const inView = useMemo(
    () =>
      sortCards(
        cards.filter(
          (c) => c.case_id === caseId && (activeLabel ? (c.labels ?? []).includes(activeLabel.label_id) : view.match(c)),
        ),
      ),
    [cards, caseId, view, activeLabel],
  );
  const list = useMemo(() => inView.filter((c) => matchesQuery(c, query.trim())), [inView, query]);

  const selected =
    list.find((c) => c.card_id === cardParam) ??
    cards.find((c) => c.card_id === cardParam && c.case_id === caseId) ??
    list[0] ??
    null;
  const selectedIndex = selected ? list.findIndex((c) => c.card_id === selected.card_id) : -1;
  const editing = !!selected && editingId === selected.card_id;
  const showPane = paneOpen && selected !== null;

  useEffect(() => {
    publishSelection(selected?.card_id ?? null);
  }, [selected?.card_id]);
  useEffect(() => () => publishSelection(null), []);

  const select = useCallback((cardId: string | null) => {
    setEditingId(null);
    setLabelOpen(false);
    writeCardParam(cardId);
  }, []);

  const move = (delta: number) => {
    if (list.length === 0) return;
    const from = selectedIndex === -1 ? (delta > 0 ? -1 : list.length) : selectedIndex;
    const next = list[Math.min(list.length - 1, Math.max(0, from + delta))];
    select(next.card_id);
  };

  /** After a decision, go to the next card that still needs the doctor, in list order. */
  const advanceFrom = (card: ApprovalCard) => {
    const i = list.findIndex((c) => c.card_id === card.card_id);
    const ordered = i === -1 ? list : [...list.slice(i + 1), ...list.slice(0, i)];
    const next = ordered.find((c) => c.card_id !== card.card_id && needsDoctor(c));
    select(next?.card_id ?? null);
  };

  const approve = (card: ApprovalCard) => {
    if (!needsDoctor(card)) return;
    setStatus(card.card_id, "approved");
    toast.success("Approved. The order and message are ready to send.");
    advanceFrom(card);
  };

  const saveEdit = (card: ApprovalCard, edits: CardEdits, note: string) => {
    updateCard(card.card_id, { ...edits, status: "edited", doctor_note: note || card.doctor_note });
    if (note) {
      addRule(ruleFromCard(card, rules, note));
      toast.success("Approved with edits. Got it. Frontpage will remember this.");
    } else {
      toast.success("Approved with edits. The order and message are ready to send.");
    }
    setEditingId(null);
    advanceFrom(card);
  };

  const reject = (card: ApprovalCard, reason: string) => {
    setStatus(card.card_id, "rejected", reason);
    addRule(ruleFromCard(card, rules, reason));
    toast("Got it. Frontpage will remember this.");
    setRejecting(null);
    advanceFrom(card);
  };

  const startEdit = (card: ApprovalCard) => {
    if (!needsDoctor(card)) return;
    setPaneOpen(true);
    setEditingId(card.card_id);
  };

  const openLabels = () => {
    if (!selected) return;
    setPaneOpen(true);
    if (!cardParam) writeCardParam(selected.card_id);
    // Wait a frame so the pane and its Label button exist before the popover anchors to it.
    requestAnimationFrame(() => setLabelOpen(true));
  };

  const startReject =(card: ApprovalCard) => {
    if (!needsDoctor(card)) return;
    setPaneOpen(true);
    setRejecting(card);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || isTypingTarget(e.target) || modalOpen()) return;
    // While editing, only Esc acts from outside the form, so a stray key never signs unsaved edits.
    if (editing) {
      if (e.key === "Escape") setEditingId(null);
      return;
    }
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === "Enter") {
      if (selected) {
        e.preventDefault();
        approve(selected);
      }
      return;
    }
    if (mod || e.altKey) return;
    switch (e.key) {
      case "j":
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "k":
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Enter":
        if (selected) {
          e.preventDefault();
          if (!cardParam) writeCardParam(selected.card_id);
          setPaneOpen(true);
        }
        break;
      case "Escape":
        setPaneOpen(false);
        break;
      case "/":
        e.preventDefault();
        searchRef.current?.focus();
        break;
      case "a":
        if (selected) approve(selected);
        break;
      case "e":
        if (selected) {
          e.preventDefault();
          startEdit(selected);
        }
        break;
      case "r":
        if (selected) {
          e.preventDefault();
          startReject(selected);
        }
        break;
      case "l":
        if (selected) {
          e.preventDefault();
          openLabels();
        }
        break;
    }
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const onCommandApprove = useEffectEvent(() => {
    if (selected && !editing) approve(selected);
  });
  useEffect(() => onApproveRequest(() => onCommandApprove()), []);

  const onCommandLabel = useEffectEvent(() => {
    if (selected && !editing) openLabels();
  });
  useEffect(() => onLabelRequest(() => onCommandLabel()), []);

  const listEl = (
    <InboxList
      title={activeLabel?.name ?? view.label}
      labelColor={activeLabel?.color}
      view={view}
      caseLabel={caseInfo?.label ?? caseId}
      cards={list}
      totalInView={inView.length}
      selectedId={selected?.card_id ?? null}
      onSelect={(id) => {
        select(id);
        setPaneOpen(true);
      }}
      query={query}
      onQueryChange={setQuery}
      searchRef={searchRef}
      now={now}
      lastRun={latestRun(caseId)}
      needsYouHref={inboxHref({ caseId })}
    />
  );

  const paneProps = selected && {
    card: selected,
    editing,
    position: { index: selectedIndex, total: list.length },
    labelOpen,
    onLabelOpenChange: setLabelOpen,
    contextLabel: activeLabel,
    onApprove: () => approve(selected),
    onStartEdit: () => startEdit(selected),
    onCancelEdit: () => setEditingId(null),
    onSaveEdit: (edits: CardEdits, note: string) => saveEdit(selected, edits, note),
    onReject: () => startReject(selected),
    onClose: () => {
      setEditingId(null);
      setPaneOpen(false);
    },
    onPrev: () => move(-1),
    onNext: () => move(1),
  };

  // Phone: one column. The card shows only after the doctor opens one (?card=), with Back to the list.
  if (!wide) {
    return (
      <div className="flex h-full min-h-0 w-full">
        {showPane && cardParam && paneProps ? (
          <DetailPane key={paneProps.card.card_id} {...paneProps} onBack={() => select(null)} />
        ) : (
          listEl
        )}
        <RejectDialog
          card={rejecting}
          onOpenChange={(open) => {
            if (!open) setRejecting(null);
          }}
          onConfirm={(reason) => rejecting && reject(rejecting, reason)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 w-full">
      {showPane && paneProps ? (
        <ResizablePanelGroup orientation="horizontal" className="min-h-0">
          <ResizablePanel id="inbox-list" defaultSize="44" minSize="26">
            {listEl}
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel id="inbox-detail" defaultSize="56" minSize="34">
            <DetailPane key={paneProps.card.card_id} {...paneProps} />
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        listEl
      )}
      <RejectDialog
        card={rejecting}
        onOpenChange={(open) => {
          if (!open) setRejecting(null);
        }}
        onConfirm={(reason) => rejecting && reject(rejecting, reason)}
      />
    </div>
  );
}
