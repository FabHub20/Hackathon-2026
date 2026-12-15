"use client";

import { useRef, useState } from "react";

import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/api/errors";

/**
 * A destructive action in two steps: the first click asks for confirmation in plain words,
 * the second one acts. Focus moves to the question, then back to the button if cancelled.
 */
export function ConfirmActionButton({
  action,
  label,
  question,
  confirmLabel,
  cancelLabel,
  pendingLabel,
  doneMessage,
  errors,
  errorTitle,
  accessibleLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  label: string;
  question: string;
  confirmLabel: string;
  cancelLabel: string;
  pendingLabel: string;
  doneMessage?: string;
  errors: ErrorMessages;
  errorTitle: string;
  /** Names the record for screen readers when several delete buttons share one page. */
  accessibleLabel?: string;
}) {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLParagraphElement>(null);

  if (!asking) {
    return (
      <Button
        ref={opener}
        type="button"
        variant="secondary"
        aria-label={accessibleLabel}
        onClick={() => {
          setAsking(true);
          requestAnimationFrame(() => prompt.current?.focus());
        }}
      >
        {label}
      </Button>
    );
  }
  return (
    <div className="space-y-3 rounded-xl border-2 border-danger bg-danger-light p-4">
      <p ref={prompt} tabIndex={-1} className="text-lg font-semibold text-text-dark">
        {question}
      </p>
      <div className="flex flex-wrap gap-3">
        <ActionButton
          action={action}
          label={confirmLabel}
          pendingLabel={pendingLabel}
          doneMessage={doneMessage}
          errors={errors}
          errorTitle={errorTitle}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setAsking(false);
            requestAnimationFrame(() => opener.current?.focus());
          }}
        >
          {cancelLabel}
        </Button>
      </div>
    </div>
  );
}
