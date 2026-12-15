import { RegistrationEditForm } from "@/components/access/registration-edit-form";
import { ActionButton } from "@/components/forms/action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { SectionTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { Facts } from "@/components/facts";
import { PaymentPanel } from "@/components/payment/payment-panel";
import { api } from "@/lib/api/client";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatShortDate, localized } from "@/lib/i18n/format";

import {
  startPayment,
  submitRegistration,
  updateRegistration,
  uploadRegistrationDocument,
} from "./actions";
import { AccessTitle } from "./access-title";
import { NoLink } from "./no-link";

// Documents are refused by the API once the file is settled.
const settled: readonly Schemas["RegistrationStatus"][] = ["confirmed", "rejected", "cancelled"];

const documentFiles = "application/pdf,image/png,image/jpeg,image/webp";

function documentState(
  type: Schemas["PublicDocumentType"],
  documents: Schemas["PublicDocument"][],
  locale: Locale,
  t: Dictionary["access"],
): string {
  const latest = documents.findLast((document) => document.document_type_id === type.id);
  if (!latest) return t.documentMissing;
  if (latest.validated_at) return t.documentValidated;
  return fill(t.documentReceived, { date: formatShortDate(latest.uploaded_at, locale) });
}

export async function RegistrationView({
  token,
  locale,
  dict,
}: {
  token: string;
  locale: Locale;
  dict: Dictionary;
}) {
  const { data: registration, response } = await api.GET("/api/v1/public/registrations/me", {
    params: { header: { "X-Access-Token": token } },
  });
  if (response.status === 404) {
    return <NoLink kind="registration" locale={locale} dict={dict} expired />;
  }
  if (!registration) throw new Error(`Registration request failed with status ${response.status}`);
  const t = dict.access;
  const facts: [string, string][] = [
    [t.status, dict.enums.registrationStatus[registration.status]],
    [
      t.stand,
      registration.stand_number ? fill(t.standNumber, { number: registration.stand_number }) : t.standPending,
    ],
  ];
  if (registration.fee_amount) facts.push([t.fee, formatMoney(registration.fee_amount, locale)]);

  return (
    <>
      <AccessTitle title={t.registrationTitle} fair={registration.fair} locale={locale} dict={dict} />
      <Facts items={facts} />
      <PaymentPanel
        payment={registration.payment}
        pay={startPayment.bind(null, "registration", locale)}
        locale={locale}
        dict={dict}
      />

      <section aria-labelledby="documents-title" className="mt-12">
        <SectionTitle id="documents-title">{t.documentsTitle}</SectionTitle>
        <ul className="space-y-3 text-lg">
          {registration.document_types.map((type) => (
            <li key={type.id} className="rounded-xl border-2 border-secondary p-4">
              <p className="font-semibold text-text-dark">
                {localized(type.label, locale)}
                {type.required && ` (${t.documentRequired})`}
              </p>
              <p>{documentState(type, registration.documents, locale, t)}</p>
            </li>
          ))}
        </ul>
        {!settled.includes(registration.status) && registration.document_types.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-4 text-xl font-bold text-text-dark">{t.uploadTitle}</h3>
            <UploadForm
              action={uploadRegistrationDocument}
              fileLabel={t.file}
              fileHint={t.fileHint}
              accept={documentFiles}
              submitLabel={t.uploadSubmit}
              pendingLabel={dict.common.sending}
              doneMessage={t.uploaded}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
              documentType={{
                label: t.documentType,
                options: registration.document_types.map((type) => ({
                  value: type.id,
                  label: localized(type.label, locale),
                })),
                expiresLabel: t.expiresAt,
                expiresHint: t.expiresAtHint,
                optional: dict.common.optional,
              }}
            />
          </div>
        )}
      </section>

      <section aria-labelledby="edit-title" className="mt-12">
        <SectionTitle id="edit-title">{t.editTitle}</SectionTitle>
        {registration.editable ? (
          <RegistrationEditForm
            action={updateRegistration}
            registration={registration}
            texts={{
              form: dict.registrationForm,
              optional: dict.common.optional,
              activity: dict.enums.activity,
              legalIdType: dict.enums.legalIdType,
            }}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
            saveLabel={dict.common.save}
            savedMessage={t.saved}
            pendingLabel={dict.common.sending}
          />
        ) : (
          <Notice>{t.lockedText}</Notice>
        )}
      </section>

      {registration.editable && (
        <section aria-labelledby="submit-title" className="mt-12">
          <SectionTitle id="submit-title">{t.submitTitle}</SectionTitle>
          <p className="mb-4 text-lg">{t.submitText}</p>
          <ActionButton
            action={submitRegistration}
            label={t.submitButton}
            pendingLabel={dict.common.sending}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
          />
        </section>
      )}
    </>
  );
}
