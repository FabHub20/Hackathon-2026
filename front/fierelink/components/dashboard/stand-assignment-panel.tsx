"use client";

import { useState } from "react";

import { DetailCard, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { type ErrorMessages, errorsOf, useFormAction } from "@/components/forms/use-form-action";
import { ErrorSummary } from "@/components/ui/error-summary";
import { type Option, SelectField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";

/** Stand suggestion, ranking review, manual choice and confirmation workflow for organizers. */
export function StandAssignmentPanel({
  standStatus,
  currentStandId,
  currentStandLabel,
  suggestions,
  standOptions,
  locale,
  dict,
  onSuggest,
  onConfirm,
  onUnassign,
}: {
  standStatus: Schemas["StandStatus"];
  currentStandId: string | null;
  currentStandLabel: string | null;
  suggestions: Schemas["StandSuggestionRead"][];
  standOptions: Option[];
  locale: Locale;
  dict: Dictionary;
  onSuggest: (state: ActionState, form: FormData) => Promise<ActionState>;
  onConfirm: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUnassign: (state: ActionState, form: FormData) => Promise<ActionState>;
}) {
  const t = dict.dashboard;
  const common = dict.common;
  const errors: ErrorMessages = dict.errors;

  const [selectedStandId, setSelectedStandId] = useState(
    currentStandId ?? suggestions[0]?.stand_id ?? standOptions[0]?.value ?? "",
  );
  const { state: confirmState, pending: confirming, onSubmit: submitConfirm } =
    useFormAction(onConfirm);
  const { summary: confirmSummary, field: confirmField } = errorsOf(confirmState, errors, {
    stand_id: t.chooseStandField,
  });

  const confirmResult =
    confirmState.status === "success" && confirmState.message
      ? confirmState.message.split(":")
      : null;

  const badgeTone =
    standStatus === "assigned" ? "success" : standStatus === "suggested" ? "warning" : "neutral";

  return (
    <div className="space-y-6">
      <DetailCard
        title={t.currentStand}
        badge={<StatusBadge tone={badgeTone}>{dict.enums.standStatus[standStatus]}</StatusBadge>}
      >
        <div className="space-y-4">
          <p className="text-xl font-semibold text-text-dark">
            {currentStandLabel ?? dict.enums.standStatus.unassigned}
          </p>
          <div className="flex flex-wrap gap-4">
            <ActionButton
              action={onSuggest}
              label={t.suggestStandButton}
              pendingLabel={common.sending}
              doneMessage={t.suggestStandDone}
              errors={errors}
              errorTitle={common.errorSummary}
            />
            {currentStandId && (
              <ActionButton
                action={onUnassign}
                label={t.unassignStandButton}
                pendingLabel={common.sending}
                doneMessage={t.unassignStandDone}
                errors={errors}
                errorTitle={common.errorSummary}
                variant="secondary"
              />
            )}
          </div>
        </div>
      </DetailCard>

      {suggestions.length > 0 ? (
        <DetailCard title={t.topSuggestionsTitle}>
          <ul className="space-y-3">
            {suggestions.slice(0, 5).map((suggestion) => (
              <li
                key={suggestion.stand_id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-secondary p-4"
              >
                <div className="space-y-1">
                  <p className="text-lg font-bold text-text-dark">
                    Stand {suggestion.stand_number} · {localized(suggestion.zone_name, locale)} (
                    {suggestion.site_name})
                  </p>
                  <p className="text-base text-text-body">
                    {suggestion.length_m} m
                    {suggestion.has_electricity && ` · ${t.electricity}`} ·{" "}
                    {fill(t.scoreLabel, { score: suggestion.score })}
                  </p>
                  <ul className="flex flex-wrap gap-2 pt-1">
                    {suggestion.reasons.map((reason) => (
                      <li
                        key={reason}
                        className="rounded-full bg-secondary-light px-3 py-0.5 text-sm font-medium text-text-dark"
                      >
                        {dict.enums.suggestionReason[reason]}
                      </li>
                    ))}
                  </ul>
                </div>
                <ActionButton
                  action={onConfirm}
                  fields={{ stand_id: suggestion.stand_id }}
                  label={t.confirmStandButton}
                  pendingLabel={common.sending}
                  doneMessage={fill(t.confirmStandDone, { number: suggestion.stand_number })}
                  errors={errors}
                  errorTitle={common.errorSummary}
                  variant="secondary"
                />
              </li>
            ))}
          </ul>
        </DetailCard>
      ) : (
        <Notice tone="info">{t.noSuggestions}</Notice>
      )}

      {standOptions.length > 0 && (
        <DetailCard title={t.chooseStandField}>
          <form onSubmit={submitConfirm} noValidate className="space-y-5">
            {confirmSummary && <ErrorSummary title={common.errorSummary} {...confirmSummary} />}
            {confirmResult && (
              <Notice tone="success">
                {fill(
                  confirmResult[0] === "no_email"
                    ? t.confirmStandDoneNoEmail
                    : t.confirmStandDone,
                  { number: confirmResult[1] ?? "" },
                )}
              </Notice>
            )}
            <SelectField
              name="stand_id"
              id="manual-stand-id"
              label={t.chooseStandField}
              options={[
                { value: "", label: t.chooseStandPlaceholder },
                ...standOptions,
              ]}
              value={selectedStandId}
              onChange={(event) => setSelectedStandId(event.target.value)}
              error={confirmField("stand_id")}
            />
            <SubmitButton pending={confirming} pendingLabel={common.sending}>
              {t.confirmStandButton}
            </SubmitButton>
          </form>
        </DetailCard>
      )}
    </div>
  );
}
