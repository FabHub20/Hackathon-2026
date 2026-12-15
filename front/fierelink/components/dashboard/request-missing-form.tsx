"use client";

import { useState } from "react";

import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { CheckboxField, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Marks a registration incomplete and emails the exhibitor the list of missing items. */
export function RequestMissingForm({
  action,
  missingDocLabels,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  missingDocLabels: string[];
  t: Dictionary["dashboard"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const [selectedDocs, setSelectedDocs] = useState<string[]>(missingDocLabels);
  const [extraText, setExtraText] = useState("");
  const { state, pending, onSubmit } = useFormAction(action);
  const { summary, field } = errorsOf(state, errors, { missing_items: t.missingItemsField });

  const combined = [...selectedDocs.map((label) => `- ${label}`), extraText.trim()]
    .filter(Boolean)
    .join("\n");

  function toggleDoc(label: string) {
    setSelectedDocs((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label],
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <p className="text-lg text-text-body">{t.requestMissingIntro}</p>
      {summary && <ErrorSummary title={common.errorSummary} {...summary} />}
      {state.status === "success" && (
        <Notice tone="success">
          {state.message === "no_email" ? t.requestMissingNoEmail : t.requestMissingSent}
        </Notice>
      )}
      {missingDocLabels.length > 0 && (
        <div className="space-y-3 rounded-xl border-2 border-secondary p-4">
          <p className="text-lg font-semibold text-text-dark">{t.missingDocsTitle}</p>
          {missingDocLabels.map((label, idx) => (
            <CheckboxField
              key={label}
              name={`doc_check_${idx}`}
              id={`missing-doc-${idx}`}
              label={label}
              checked={selectedDocs.includes(label)}
              onChange={() => toggleDoc(label)}
            />
          ))}
        </div>
      )}
      <TextArea
        name="extra_missing_text"
        id="extra-missing-text"
        label={t.missingItemsField}
        hint={t.missingItemsHint}
        optionalLabel={selectedDocs.length > 0 ? common.optional : undefined}
        value={extraText}
        onChange={(event) => setExtraText(event.target.value)}
        error={field("missing_items")}
      />
      <input type="hidden" name="missing_items" value={combined} />
      <SubmitButton pending={pending} pendingLabel={common.sending} variant="secondary">
        {t.requestMissingSubmit}
      </SubmitButton>
    </form>
  );
}
