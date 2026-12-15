"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill } from "@/lib/i18n/format";
import { dequeue, readQueue, retryableCodes, subscribeQueue } from "@/lib/survey-queue";

const RETRY_EVERY_MS = 60_000;

/**
 * On a volunteer's tablet: how many answers wait for the network, sent by themselves when
 * the connection comes back (and every minute meanwhile), or at once with the button.
 */
export function OfflineQueue({
  slug,
  send,
  t,
}: {
  slug: string;
  send: (answers: Schemas["SurveyAnswerInput"][], faxNumber: string) => Promise<ActionState>;
  t: Dictionary["survey"];
}) {
  const count = useSyncExternalStore(
    subscribeQueue,
    () => readQueue(slug).length,
    () => 0,
  );
  const [sending, setSending] = useState(false);
  const [report, setReport] = useState("");
  const busy = useRef(false);

  const flush = useCallback(async () => {
    if (busy.current || !navigator.onLine) return;
    const queue = readQueue(slug);
    if (queue.length === 0) return;
    busy.current = true;
    setSending(true);
    let sent = 0;
    let dropped = 0;
    for (const entry of queue) {
      let result: ActionState;
      try {
        result = await send(entry.answers, "");
      } catch {
        result = { status: "error", code: "network_error", fields: {} };
      }
      if (result.status === "error" && retryableCodes.has(result.code)) break;
      // Sent, or refused for good (survey closed, question removed): either way it leaves the queue.
      if (result.status === "success") sent += 1;
      else dropped += 1;
      dequeue(slug, entry.id);
    }
    busy.current = false;
    setSending(false);
    setReport(
      [sent > 0 && fill(t.offlineSent, { count: sent }), dropped > 0 && fill(t.offlineDropped, { count: dropped })]
        .filter(Boolean)
        .join(" "),
    );
  }, [send, slug, t]);

  useEffect(() => {
    const retry = () => void flush();
    retry();
    window.addEventListener("online", retry);
    const timer = window.setInterval(retry, RETRY_EVERY_MS);
    return () => {
      window.removeEventListener("online", retry);
      window.clearInterval(timer);
    };
  }, [flush]);

  if (count === 0 && !report) return null;
  return (
    <div className="mb-6 space-y-3 rounded-xl border-2 border-secondary bg-bg-main p-5 text-lg text-text-dark">
      <p role="status">
        {count > 0 ? fill(t.offlineWaiting, { count }) : ""} {report}
      </p>
      {count > 0 && (
        <Button type="button" variant="secondary" disabled={sending} onClick={() => void flush()}>
          {sending ? t.offlineSending : t.offlineSendNow}
        </Button>
      )}
    </div>
  );
}
