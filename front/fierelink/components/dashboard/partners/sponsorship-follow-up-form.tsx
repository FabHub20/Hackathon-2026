"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { type Option, SelectField, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** Status, visual, place on the map and invoice of a partnership. */
export function SponsorshipFollowUpForm({
  action,
  sponsorship,
  statuses,
  visualStatuses,
  zones,
  t,
  common,
  errors,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  sponsorship: Schemas["SponsorshipRead"];
  statuses: Option[];
  visualStatuses: Option[];
  zones: Option[];
  t: Dictionary["partners"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const labels = {
    status: t.statusField,
    visual_status: t.visualStatusField,
    zone_id: t.zoneField,
    invoice_number: t.invoiceNumber,
  };
  return (
    <CrudForm
      action={action}
      labels={labels}
      errors={errors}
      errorTitle={common.errorSummary}
      submitLabel={common.save}
      pendingLabel={common.sending}
      doneMessage={t.followUpSaved}
    >
      {(field) => (
        // Quote, payment and display buttons change the partnership too: new values remount the
        // fields with them, so saving here never writes an outdated status back.
        <div key={sponsorship.updated_at} className="grid gap-6 sm:grid-cols-2">
          <SelectField
            name="status"
            label={t.statusField}
            options={statuses}
            defaultValue={sponsorship.status}
            error={field("status")}
          />
          <SelectField
            name="visual_status"
            label={t.visualStatusField}
            options={visualStatuses}
            defaultValue={sponsorship.visual_status}
            error={field("visual_status")}
          />
          <SelectField
            name="zone_id"
            label={t.zoneField}
            options={[{ value: "", label: t.noZone }, ...zones]}
            defaultValue={sponsorship.zone_id ?? ""}
            optionalLabel={common.optional}
            error={field("zone_id")}
          />
          <TextField
            name="invoice_number"
            label={t.invoiceNumber}
            defaultValue={sponsorship.invoice_number ?? ""}
            optionalLabel={common.optional}
            error={field("invoice_number")}
          />
        </div>
      )}
    </CrudForm>
  );
}
