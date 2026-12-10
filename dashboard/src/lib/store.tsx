"use client";

// Client-side state for doctor decisions and newly learned rules, so the demo works with no backend.
// The backend team replaces the bodies of approve/edit/reject with calls to Sim workflows.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { getCards, getRules } from "@/lib/data";
import { DEFAULT_LABELS, SAMPLE_CARD_LABELS } from "@/lib/labels";
import type { ApprovalCard, CardStatus, Label, LabelColor, Rule } from "@/lib/types";

interface Store {
  cards: ApprovalCard[];
  rules: Rule[];
  setStatus: (cardId: string, status: CardStatus, note?: string) => void;
  updateCard: (cardId: string, patch: Partial<ApprovalCard>) => void;
  addRule: (rule: Rule) => void;
  labels: Label[];
  toggleCardLabel: (cardId: string, labelId: string) => void;
  createLabel: (name: string, color: LabelColor) => Label;
  renameLabel: (labelId: string, name: string) => void;
  deleteLabel: (labelId: string) => void;
  restoreLabel: (label: Label, index: number, cardIds: string[]) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<ApprovalCard[]>(() =>
    getCards().map((c) => ({ ...c, labels: c.labels ?? SAMPLE_CARD_LABELS[c.card_id] ?? [] })),
  );
  const [labels, setLabels] = useState<Label[]>(DEFAULT_LABELS);
  const [rules, setRules] = useState<Rule[]>(() => getRules());

  const setStatus = useCallback((cardId: string, status: CardStatus, note?: string) => {
    setCards((prev) =>
      prev.map((c) => (c.card_id === cardId ? { ...c, status, doctor_note: note ?? c.doctor_note } : c)),
    );
  }, []);

  const updateCard = useCallback((cardId: string, patch: Partial<ApprovalCard>) => {
    setCards((prev) => prev.map((c) => (c.card_id === cardId ? { ...c, ...patch } : c)));
  }, []);

  const addRule = useCallback((rule: Rule) => setRules((prev) => [rule, ...prev]), []);

  const toggleCardLabel = useCallback((cardId: string, labelId: string) => {
    setCards((prev) =>
      prev.map((c) => {
        if (c.card_id !== cardId) return c;
        const has = (c.labels ?? []).includes(labelId);
        return { ...c, labels: has ? (c.labels ?? []).filter((l) => l !== labelId) : [...(c.labels ?? []), labelId] };
      }),
    );
  }, []);

  const createLabel = useCallback((name: string, color: LabelColor) => {
    const label: Label = { label_id: `L-${Date.now().toString(36)}`, name: name.trim(), color };
    setLabels((prev) => [...prev, label]);
    return label;
  }, []);

  const renameLabel = useCallback((labelId: string, name: string) => {
    setLabels((prev) => prev.map((l) => (l.label_id === labelId ? { ...l, name: name.trim() } : l)));
  }, []);

  const deleteLabel = useCallback((labelId: string) => {
    setLabels((prev) => prev.filter((l) => l.label_id !== labelId));
    setCards((prev) => prev.map((c) => ({ ...c, labels: (c.labels ?? []).filter((l) => l !== labelId) })));
  }, []);

  // Undo for deleteLabel: puts the label back at its old position, with its old id, on the same cards.
  const restoreLabel = useCallback((label: Label, index: number, cardIds: string[]) => {
    setLabels((prev) => {
      if (prev.some((l) => l.label_id === label.label_id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, label);
      return next;
    });
    const ids = new Set(cardIds);
    setCards((prev) =>
      prev.map((c) =>
        ids.has(c.card_id) && !(c.labels ?? []).includes(label.label_id)
          ? { ...c, labels: [...(c.labels ?? []), label.label_id] }
          : c,
      ),
    );
  }, []);

  const value = useMemo(
    () => ({ cards, rules, setStatus, updateCard, addRule, labels, toggleCardLabel, createLabel, renameLabel, deleteLabel, restoreLabel }),
    [cards, rules, setStatus, updateCard, addRule, labels, toggleCardLabel, createLabel, renameLabel, deleteLabel, restoreLabel],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
