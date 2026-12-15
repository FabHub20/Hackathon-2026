"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getSnapshot() {
  return navigator.onLine;
}

function getServerSnapshot() {
  return true;
}

/** Discreet high-contrast online/offline status pill for PWA clarity. */
export function NetworkBadge({ onlineLabel, offlineLabel }: { onlineLabel: string; offlineLabel: string }) {
  const online = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <span
      role="status"
      aria-live="polite"
      className={
        online
          ? "inline-flex items-center gap-2 rounded-full border-[1.5px] border-secondary bg-primary-dark px-3 py-1 text-sm font-semibold text-text-light"
          : "inline-flex items-center gap-2 rounded-full border-2 border-text-dark bg-secondary px-3 py-1 text-sm font-bold text-text-dark"
      }
    >
      <span
        aria-hidden="true"
        className={`size-2.5 rounded-full ${online ? "bg-emerald-300" : "bg-danger"}`}
      />
      <span>{online ? onlineLabel : offlineLabel}</span>
    </span>
  );
}
