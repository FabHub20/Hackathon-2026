"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";

export type ApplicationLabels = {
  legend: string;
  funder: string;
  call: string;
  noCall: string;
  fair: string;
  wholeActivity: string;
  status: string;
  amountRequested: string;
  amountGranted: string;
  submittedAt: string;
  decisionAt: string;
  paidAt: string;
  reportDueAt: string;
  responsible: string;
  nobody: string;
  datesLegend: string;
  optional: string;
};

type CallOption = Option & { funderId: string };

/** Create or follow a grant application: who funds it, for which fair, and where it stands. */
export function ApplicationForm({
  action,
  application,
  funders,
  calls,
  fairs,
  statuses,
  members,
  labels,
  errors,
  errorTitle,
  submitLabel,
  pendingLabel,
  doneMessage,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  application?: Schemas["GrantApplicationRead"];
  funders: Option[];
  calls: CallOption[];
  fairs: Option[];
  statuses: Option[];
  members: Option[];
  labels: ApplicationLabels;
  errors: ErrorMessages;
  errorTitle: string;
  submitLabel: string;
  pendingLabel: string;
  doneMessage?: string;
}) {
  const [funderId, setFunderId] = useState(application?.funder_id ?? funders[0]?.value ?? "");
  const funderCalls = calls.filter((call) => call.funderId === funderId);
  const day = (value?: string | null) => value?.slice(0, 10) ?? "";

  return (
    <CrudForm
      action={action}
      labels={{
        funder_id: labels.funder,
        grant_call_id: labels.call,
        fair_id: labels.fair,
        status: labels.status,
        amount_requested: labels.amountRequested,
        amount_granted: labels.amountGranted,
      }}
      errors={errors}
      errorTitle={errorTitle}
      submitLabel={submitLabel}
      pendingLabel={pendingLabel}
      doneMessage={doneMessage}
    >
      {(field) => (
        <>
          <Fieldset legend={labels.legend}>
            <div className="grid gap-6 sm:grid-cols-2">
              <SelectField
                name="funder_id"
                label={labels.funder}
                options={funders}
                value={funderId}
                onChange={(event) => setFunderId(event.target.value)}
                error={field("funder_id")}
              />
              <SelectField
                // Remounted with the funder, so a call of another funder is never kept.
                key={funderId}
                name="grant_call_id"
                label={labels.call}
                options={[{ value: "", label: labels.noCall }, ...funderCalls]}
                defaultValue={application?.funder_id === funderId ? (application?.grant_call_id ?? "") : ""}
                optionalLabel={labels.optional}
                error={field("grant_call_id")}
              />
              <SelectField
                name="fair_id"
                label={labels.fair}
                options={[{ value: "", label: labels.wholeActivity }, ...fairs]}
                defaultValue={application?.fair_id ?? fairs[0]?.value ?? ""}
                optionalLabel={labels.optional}
                error={field("fair_id")}
              />
              <SelectField
                name="status"
                label={labels.status}
                options={statuses}
                defaultValue={application?.status ?? "to_prepare"}
                error={field("status")}
              />
              <TextField
                name="amount_requested"
                label={labels.amountRequested}
                inputMode="decimal"
                defaultValue={application?.amount_requested ?? ""}
                optionalLabel={labels.optional}
                error={field("amount_requested")}
              />
              <TextField
                name="amount_granted"
                label={labels.amountGranted}
                inputMode="decimal"
                defaultValue={application?.amount_granted ?? ""}
                optionalLabel={labels.optional}
                error={field("amount_granted")}
              />
              <SelectField
                name="responsible_id"
                label={labels.responsible}
                options={[{ value: "", label: labels.nobody }, ...members]}
                defaultValue={application?.responsible_id ?? ""}
                optionalLabel={labels.optional}
                error={field("responsible_id")}
              />
            </div>
          </Fieldset>
          <Fieldset legend={labels.datesLegend}>
            <div className="grid gap-6 sm:grid-cols-2">
              <TextField
                name="submitted_at"
                label={labels.submittedAt}
                type="date"
                defaultValue={day(application?.submitted_at)}
                optionalLabel={labels.optional}
                error={field("submitted_at")}
              />
              <TextField
                name="decision_at"
                label={labels.decisionAt}
                type="date"
                defaultValue={day(application?.decision_at)}
                optionalLabel={labels.optional}
                error={field("decision_at")}
              />
              <TextField
                name="paid_at"
                label={labels.paidAt}
                type="date"
                defaultValue={day(application?.paid_at)}
                optionalLabel={labels.optional}
                error={field("paid_at")}
              />
              <TextField
                name="report_due_at"
                label={labels.reportDueAt}
                type="date"
                defaultValue={day(application?.report_due_at)}
                optionalLabel={labels.optional}
                error={field("report_due_at")}
              />
            </div>
          </Fieldset>
        </>
      )}
    </CrudForm>
  );
}
