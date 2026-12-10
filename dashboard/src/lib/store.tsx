"use client";

// Client-side state for doctor decisions and newly learned rules, so the demo works with no backend.
// The backend team replaces the bodies of approve/edit/reject with calls to Sim workflows.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { getCards, getRules } from "@/lib/data";
import type { ApprovalCard, CardStatus, Rule } from "@/lib/types";

interface Store {
  cards: ApprovalCard[];
  rules: Rule[];
  setStatus: (cardId: string, status: CardStatus, note?: string) => void;
  updateCard: (cardId: string, patch: Partial<ApprovalCard>) => void;
  addRule: (rule: Rule) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<ApprovalCard[]>(() => getCards());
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

  const value = useMemo(
    () => ({ cards, rules, setStatus, updateCard, addRule }),
    [cards, rules, setStatus, updateCard, addRule],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
