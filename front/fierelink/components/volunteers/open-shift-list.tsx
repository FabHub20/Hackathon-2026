"use client";

import { useState, useTransition } from "react";

import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import type { ActionState } from "@/lib/api/errors";

export type OpenShiftItem = {
  id: string;
  title: string;
  when: string;
  place: string;
  fair: string;
  places: string;
  skill?: { text: string; ok: boolean };
};

/**
 * Shifts a volunteer can take with one tap. The outcome is announced above the list, which
 * stays in place: the taken shift itself leaves the list and moves to "my shifts".
 */
export function OpenShiftList({
  shifts,
  take,
  labels,
  errors,
}: {
  shifts: OpenShiftItem[];
  take: (shiftId: string) => Promise<ActionState>;
  labels: { take: string; takeNamed: string; taken: string; empty: string; sending: string };
  errors: Record<string, string>;
}) {
  const [outcome, setOutcome] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function onTake(shiftId: string) {
    setBusy(shiftId);
    startTransition(async () => {
      const result = await take(shiftId);
      setOutcome(
        result.status === "error"
          ? { tone: "error", text: errors[result.code] ?? errors.server_error }
          : { tone: "success", text: labels.taken },
      );
      setBusy(null);
    });
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite">{outcome && <Notice tone={outcome.tone}>{outcome.text}</Notice>}</div>
      {shifts.length === 0 ? (
        <EmptyState message={labels.empty} />
      ) : (
        <ul className="space-y-4">
          {shifts.map((shift) => (
            <li key={shift.id}>
              <DetailCard title={shift.title} badge={<StatusBadge tone="warning">{shift.places}</StatusBadge>}>
                <div className="space-y-2 text-lg">
                  <p className="font-semibold">{shift.when}</p>
                  {shift.place && <p>{shift.place}</p>}
                  <p className="text-base">{shift.fair}</p>
                  {shift.skill && (
                    <p>
                      <StatusBadge tone={shift.skill.ok ? "success" : "neutral"}>{shift.skill.text}</StatusBadge>
                    </p>
                  )}
                </div>
                <div className="mt-4">
                  <Button
                    type="button"
                    disabled={busy !== null}
                    aria-label={labels.takeNamed.replace("{name}", `${shift.title}, ${shift.when}`)}
                    onClick={() => onTake(shift.id)}
                  >
                    {busy === shift.id ? labels.sending : labels.take}
                  </Button>
                </div>
              </DetailCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
