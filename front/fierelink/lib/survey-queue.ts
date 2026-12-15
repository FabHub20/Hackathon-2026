import type { Schemas } from "@/lib/api/types";

/**
 * Answers typed on a volunteer's tablet while the network is down. They stay in this
 * browser only until they are sent, and are erased as soon as the API has them.
 * Survey answers are anonymous: no name or contact is ever stored here.
 */
export type QueuedResponse = {
  id: string;
  savedAt: string;
  answers: Schemas["SurveyAnswerInput"][];
};

/** A day of a busy fair, with room to spare; beyond it the oldest answers would be lost. */
export const QUEUE_LIMIT = 1000;

const CHANGED = "fierelink:survey-queue";
const keyOf = (slug: string) => `fierelink:survey-queue:${slug}`;

export function readQueue(slug: string): QueuedResponse[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(keyOf(slug)) ?? "[]");
    return Array.isArray(parsed) ? (parsed as QueuedResponse[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(slug: string, queue: QueuedResponse[]) {
  if (queue.length === 0) localStorage.removeItem(keyOf(slug));
  else localStorage.setItem(keyOf(slug), JSON.stringify(queue));
  window.dispatchEvent(new Event(CHANGED));
}

/** False when the browser refused to store (full or private mode): the answer is not saved. */
export function enqueue(slug: string, answers: Schemas["SurveyAnswerInput"][]): boolean {
  const queue = readQueue(slug);
  if (queue.length >= QUEUE_LIMIT) return false;
  try {
    writeQueue(slug, [...queue, { id: crypto.randomUUID(), savedAt: new Date().toISOString(), answers }]);
    return true;
  } catch {
    return false;
  }
}

export function dequeue(slug: string, id: string) {
  writeQueue(
    slug,
    readQueue(slug).filter((entry) => entry.id !== id),
  );
}

/** For useSyncExternalStore: other tabs (storage event) and this one (custom event). */
export function subscribeQueue(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Codes worth retrying later; any other refusal would be refused again. */
export const retryableCodes = new Set(["too_many_requests", "server_error", "network_error"]);
