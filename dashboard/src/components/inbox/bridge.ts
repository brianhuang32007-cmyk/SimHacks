// A tiny external store that lets the command menu (mounted in the sidebar) see the inbox's
// selected card and ask the inbox to approve it, without lifting state into a shared file.
import { useSyncExternalStore } from "react";

type Listener = () => void;

let selectedCardId: string | null = null;
const selectionListeners = new Set<Listener>();
const approveHandlers = new Set<() => void>();

export function publishSelection(cardId: string | null) {
  if (selectedCardId === cardId) return;
  selectedCardId = cardId;
  selectionListeners.forEach((l) => l());
}

export function useInboxSelection(): string | null {
  return useSyncExternalStore(
    (l) => {
      selectionListeners.add(l);
      return () => selectionListeners.delete(l);
    },
    () => selectedCardId,
    () => null,
  );
}

export function onApproveRequest(handler: () => void) {
  approveHandlers.add(handler);
  return () => {
    approveHandlers.delete(handler);
  };
}

export function requestApprove() {
  approveHandlers.forEach((h) => h());
}

// The command menu's "Add label..." asks the inbox to open the label picker for the selected card.
const labelHandlers = new Set<() => void>();

export function onLabelRequest(handler: () => void) {
  labelHandlers.add(handler);
  return () => {
    labelHandlers.delete(handler);
  };
}

export function requestLabel() {
  labelHandlers.forEach((h) => h());
}

// Current time, refreshed each minute. Null during server render so relative times never mismatch.
const nowListeners = new Set<Listener>();
let nowTimer: ReturnType<typeof setInterval> | null = null;
let nowValue = 0;

function readNow() {
  const minute = Math.floor(Date.now() / 60000) * 60000;
  if (minute !== nowValue) nowValue = minute;
  return nowValue;
}

export function useNow(): number | null {
  return useSyncExternalStore<number | null>(
    (l) => {
      nowListeners.add(l);
      nowTimer ??= setInterval(() => nowListeners.forEach((x) => x()), 30000);
      return () => {
        nowListeners.delete(l);
        if (nowListeners.size === 0 && nowTimer) {
          clearInterval(nowTimer);
          nowTimer = null;
        }
      };
    },
    readNow,
    () => null,
  );
}
