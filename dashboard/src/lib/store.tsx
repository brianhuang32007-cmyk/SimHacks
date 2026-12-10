"use client";

// Doctor decisions, learned rules and labels. Starts on the sample data, so the demo works with no backend.
// When the server has Sim credentials (dashboard/.env.local, see .env.example), the store loads the live
// Sim tables from /api/fp/data, refreshes them every 15 seconds, and writes every decision, rule and label
// change back through /api/fp/actions. Changes show on screen at once; a failed save says so in a toast.
import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { getCards, getRules, getRuns, setLiveData, type Dataset } from "@/lib/data";
import { DEFAULT_LABELS, SAMPLE_CARD_LABELS } from "@/lib/labels";
import type { ApprovalCard, CardStatus, Label, LabelColor, Rule, Run } from "@/lib/types";

/** "sample": the built-in sample data. "live": the Sim tables. */
export type DataSource = "sample" | "live";

interface Store {
  cards: ApprovalCard[];
  rules: Rule[];
  runs: Run[];
  source: DataSource;
  /** True once the first check for live data has answered, live or not. */
  ready: boolean;
  refresh: () => Promise<void>;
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
const POLL_MS = 15_000;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [cards, setCards] = useState<ApprovalCard[]>(() =>
    getCards().map((c) => ({ ...c, labels: c.labels ?? SAMPLE_CARD_LABELS[c.card_id] ?? [] })),
  );
  const [labels, setLabels] = useState<Label[]>(DEFAULT_LABELS);
  const [rules, setRules] = useState<Rule[]>(() => getRules());
  const [runs, setRuns] = useState<Run[]>(() => getRuns());
  const [source, setSource] = useState<DataSource>("sample");
  const [ready, setReady] = useState(false);
  const live = useRef(false);
  const pending = useRef(0); // saves in flight; a refresh waits so it never undoes a change on screen
  const cardsRef = useRef(cards);
  useEffect(() => {
    cardsRef.current = cards;
  }, [cards]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/fp/data", { cache: "no-store" });
      const body = (await res.json()) as Partial<Dataset> & { live?: boolean };
      if (!body.live || pending.current > 0) return;
      const data = body as Dataset;
      setLiveData(data);
      setCards(data.cards.map((c) => ({ ...c, labels: c.labels ?? [] })));
      setRules(data.rules);
      setRuns(data.runs);
      if (data.labels?.length) setLabels(data.labels);
      live.current = true;
      setSource("live");
    } catch {
      // offline or no server route: stay on whatever is showing
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  // Writes one change to Sim. On the sample data there is nothing to write to, as before.
  const save = useCallback(async (op: Record<string, unknown>) => {
    if (!live.current) return;
    pending.current += 1;
    try {
      const res = await fetch("/api/fp/actions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(op),
      });
      const out = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || out.ok === false) {
        toast.error(out.error ? `Not saved to Sim: ${out.error}` : "Not saved to Sim. The change is kept on this screen only.");
      }
    } catch {
      toast.error("Could not reach Sim. The change is kept on this screen only.");
    } finally {
      pending.current -= 1;
    }
  }, []);

  const setStatus = useCallback(
    (cardId: string, status: CardStatus, note?: string) => {
      const before = cardsRef.current.find((c) => c.card_id === cardId);
      setCards((prev) =>
        prev.map((c) => (c.card_id === cardId ? { ...c, status, doctor_note: note ?? c.doctor_note } : c)),
      );
      void save({ op: "card.update", card_id: cardId, patch: { status, doctor_note: note ?? before?.doctor_note ?? "" } });
    },
    [save],
  );

  const updateCard = useCallback(
    (cardId: string, patch: Partial<ApprovalCard>) => {
      setCards((prev) => prev.map((c) => (c.card_id === cardId ? { ...c, ...patch } : c)));
      void save({ op: "card.update", card_id: cardId, patch });
    },
    [save],
  );

  const addRule = useCallback(
    (rule: Rule) => {
      setRules((prev) => [rule, ...prev]);
      void save({ op: "rule.add", rule });
    },
    [save],
  );

  const toggleCardLabel = useCallback(
    (cardId: string, labelId: string) => {
      const card = cardsRef.current.find((c) => c.card_id === cardId);
      const had = (card?.labels ?? []).includes(labelId);
      setCards((prev) =>
        prev.map((c) => {
          if (c.card_id !== cardId) return c;
          const has = (c.labels ?? []).includes(labelId);
          return { ...c, labels: has ? (c.labels ?? []).filter((l) => l !== labelId) : [...(c.labels ?? []), labelId] };
        }),
      );
      const next = had ? (card?.labels ?? []).filter((l) => l !== labelId) : [...(card?.labels ?? []), labelId];
      void save({ op: "card.update", card_id: cardId, patch: { labels: next } });
    },
    [save],
  );

  const createLabel = useCallback(
    (name: string, color: LabelColor) => {
      const label: Label = { label_id: `L-${Date.now().toString(36)}`, name: name.trim(), color };
      setLabels((prev) => [...prev, label]);
      void save({ op: "label.create", label });
      return label;
    },
    [save],
  );

  const renameLabel = useCallback(
    (labelId: string, name: string) => {
      setLabels((prev) => prev.map((l) => (l.label_id === labelId ? { ...l, name: name.trim() } : l)));
      void save({ op: "label.update", label_id: labelId, patch: { name: name.trim() } });
    },
    [save],
  );

  const deleteLabel = useCallback(
    (labelId: string) => {
      setLabels((prev) => prev.filter((l) => l.label_id !== labelId));
      setCards((prev) => prev.map((c) => ({ ...c, labels: (c.labels ?? []).filter((l) => l !== labelId) })));
      void save({ op: "label.delete", label_id: labelId });
    },
    [save],
  );

  // Undo for deleteLabel: puts the label back at its old position, with its old id, on the same cards.
  const restoreLabel = useCallback(
    (label: Label, index: number, cardIds: string[]) => {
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
      void save({ op: "label.restore", label, card_ids: cardIds });
    },
    [save],
  );

  const value = useMemo(
    () => ({ cards, rules, runs, source, ready, refresh, setStatus, updateCard, addRule, labels, toggleCardLabel, createLabel, renameLabel, deleteLabel, restoreLabel }),
    [cards, rules, runs, source, ready, refresh, setStatus, updateCard, addRule, labels, toggleCardLabel, createLabel, renameLabel, deleteLabel, restoreLabel],
  );
  // Switching from the sample data to live data remounts the screens once, so every view that reads
  // src/lib/data.ts directly picks up the live rows. Later refreshes update in place.
  return (
    <StoreContext.Provider value={value}>
      <Fragment key={source}>{children}</Fragment>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
