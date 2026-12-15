"use client";

import { type FormEvent, startTransition, useActionState } from "react";

import type { FieldError } from "@/components/ui/error-summary";
import { announce } from "@/lib/announce";
import { type ActionState, idle } from "@/lib/api/errors";

export type ErrorMessages = Record<string, string>;

/**
 * Runs a server action from a form without React's automatic form reset, so a refused
 * submission keeps everything the person typed.
 *
 * `announceOnSuccess` is read out through the page's live region: for forms that disappear
 * once their action succeeds, such as the delete button of a list item.
 */
export function useFormAction(
  action: (state: ActionState, form: FormData) => Promise<ActionState>,
  announceOnSuccess?: string,
) {
  const [state, dispatch, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    const next = await action(previous, form);
    if (!next) return previous;
    if (next.status === "success" && announceOnSuccess) announce(announceOnSuccess);
    return next;
  }, idle);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  }

  return { state, pending, onSubmit };
}

/** Translated messages of an error state: one per field, and one for the whole form. */
export function errorsOf(
  state: ActionState,
  messages: ErrorMessages,
  labels: Record<string, string>,
  targets: Record<string, string> = {},
) {
  const text = (code: string) => messages[code] ?? messages.invalid;
  if (state.status !== "error") {
    return { summary: undefined, field: (): string | undefined => undefined };
  }
  const fieldErrors: FieldError[] = Object.entries(state.fields).map(([field, code]) => ({
    field,
    target: targets[field],
    label: labels[field],
    message: text(code),
  }));
  return {
    summary: { message: text(state.code), fieldErrors },
    field: (name: string): string | undefined =>
      state.fields[name] ? text(state.fields[name]) : undefined,
  };
}
