"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import { type Option, SelectField, TextArea } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";

type Labels = {
  task: string;
  taskHint: string;
  instructions: string;
  instructionsHint: string;
  language: string;
  draft: string;
  draftHint: string;
  copy: string;
  copied: string;
  optional: string;
};

/** Asks the assistant for a first draft, shown in a box the organizer can rework and copy. */
export function AssistantPanel({
  action,
  tasks,
  languages,
  defaultLanguage,
  labels,
  errors,
  errorTitle,
  submitLabel,
  pendingLabel,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  tasks: Option[];
  languages: Option[];
  defaultLanguage: string;
  labels: Labels;
  errors: ErrorMessages;
  errorTitle: string;
  submitLabel: string;
  pendingLabel: string;
}) {
  const [copiedDraft, setCopiedDraft] = useState<string | null>(null);
  return (
    <CrudForm
      action={action}
      labels={{ task: labels.task, instructions: labels.instructions, locale: labels.language }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
    >
      {(field, state) => (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <SelectField
              name="task"
              label={labels.task}
              hint={labels.taskHint}
              options={tasks}
              error={field("task")}
            />
            <SelectField
              name="locale"
              label={labels.language}
              options={languages}
              defaultValue={defaultLanguage}
              error={field("locale")}
            />
          </div>
          <TextArea
            name="instructions"
            label={labels.instructions}
            hint={labels.instructionsHint}
            maxLength={2000}
            rows={4}
            optionalLabel={labels.optional}
            error={field("instructions")}
          />
          {state.status === "success" && state.message && (
            <div className="space-y-3 rounded-xl border-2 border-secondary p-4">
              <TextArea
                key={state.message}
                name="draft"
                id="assistant-draft"
                label={labels.draft}
                hint={labels.draftHint}
                defaultValue={state.message}
                rows={12}
                // Not part of the next request: the draft stays on this screen.
                form="assistant-draft-only"
              />
              <div className="flex flex-wrap items-center gap-4">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={async () => {
                    const box = document.getElementById("assistant-draft") as HTMLTextAreaElement | null;
                    const text = box?.value ?? state.message ?? "";
                    await navigator.clipboard.writeText(text);
                    setCopiedDraft(text);
                  }}
                >
                  {labels.copy}
                </Button>
                <p role="status" className="text-lg">
                  {copiedDraft !== null ? labels.copied : ""}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </CrudForm>
  );
}
