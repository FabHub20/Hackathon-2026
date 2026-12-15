import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { FollowUpForm } from "@/components/dashboard/follow-up-form";
import { RequestMissingForm } from "@/components/dashboard/request-missing-form";
import { DetailCard, StatusBadge } from "@/components/dashboard/shell";
import { StandAssignmentPanel } from "@/components/dashboard/stand-assignment-panel";
import { Facts } from "@/components/facts";
import { ActionButton } from "@/components/forms/action-button";
import { PageTitle, SectionTitle } from "@/components/page-title";
import { Notice } from "@/components/ui/notice";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { registrationStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatMoney, formatNumber, formatShortDate, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import {
  confirmStandForRegistration,
  markCallBack,
  refuseDocument,
  requestMissingItems,
  setDocumentValidation,
  suggestStandForRegistration,
  unassignStand,
  updateFollowUp,
} from "../../actions";

type Props = PageProps<"/[lang]/dashboard/registrations/[id]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).dashboard.manageTitle };
}

async function RegistrationFile({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.dashboard;
  const form = dict.registrationForm;
  const { headers } = await requireUser(locale);
  const registration = expectData(
    await api.GET("/api/v1/registrations/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const [exhibitorResult, fairResult, documents, suggestionsResult, sites] = await Promise.all([
    api.GET("/api/v1/exhibitors/{exhibitor_id}", {
      headers,
      params: { path: { exhibitor_id: registration.exhibitor_id } },
    }),
    api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: registration.fair_id } } }),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/registrations/{parent_id}/registration-documents", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    api.GET("/api/v1/registrations/{registration_id}/stand-suggestions", {
      headers,
      params: { path: { registration_id: id }, query: { limit: 10 } },
    }),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/sites", {
          headers,
          params: { path: { parent_id: registration.fair_id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
  ]);
  const exhibitor = expectData(exhibitorResult, locale);
  const fair = expectData(fairResult, locale);
  const suggestions = suggestionsResult.response.ok && suggestionsResult.data ? suggestionsResult.data : [];

  const [documentTypes, zonesBySite] = await Promise.all([
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/organizations/{parent_id}/document-types", {
          headers,
          params: { path: { parent_id: fair.organization_id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    Promise.all(
      sites.map((site) =>
        allPages(async (limit, offset) =>
          expectData(
            await api.GET("/api/v1/sites/{parent_id}/zones", {
              headers,
              params: { path: { parent_id: site.id }, query: { limit, offset } },
            }),
            locale,
          ),
        ),
      ),
    ),
  ]);

  const zones = zonesBySite.flat();
  const standsByZone = await Promise.all(
    zones.map((zone) =>
      allPages(async (limit, offset) =>
        expectData(
          await api.GET("/api/v1/zones/{parent_id}/stands", {
            headers,
            params: { path: { parent_id: zone.id }, query: { limit, offset } },
          }),
          locale,
        ),
      ),
    ),
  );
  const stands = standsByZone.flat();
  const siteById = new Map(sites.map((s) => [s.id, s]));
  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const standById = new Map(stands.map((s) => [s.id, s]));

  const standOptions = stands.map((stand) => {
    const zone = zoneById.get(stand.zone_id);
    const site = zone ? siteById.get(zone.site_id) : undefined;
    const zoneLabel = zone ? localized(zone.name, locale) : "";
    const elec = stand.has_electricity ? ` · ${t.electricity}` : "";
    return {
      value: stand.id,
      label: `Stand ${stand.number} (${stand.length_m} m${elec}) — ${zoneLabel}${site ? ` (${site.name})` : ""}`,
    };
  });

  const currentStand = registration.stand_id ? standById.get(registration.stand_id) : undefined;
  const currentZone = currentStand ? zoneById.get(currentStand.zone_id) : undefined;
  const currentSite = currentZone ? siteById.get(currentZone.site_id) : undefined;
  const currentStandLabel = currentStand
    ? `Stand ${currentStand.number} (${currentStand.length_m} m) — ${currentZone ? localized(currentZone.name, locale) : ""}${currentSite ? ` (${currentSite.name})` : ""}`
    : null;

  const exhibitorDocTypes = documentTypes.filter((dt) => dt.applies_to === "exhibitor");
  const typeLabels = new Map(documentTypes.map((type) => [type.id, localized(type.label, locale)]));
  const uploadedTypeIds = new Set(documents.map((doc) => doc.document_type_id));
  const missingDocLabels = exhibitorDocTypes
    .filter((dt) => dt.required && !uploadedTypeIds.has(dt.id))
    .map((dt) => localized(dt.label, locale));

  const yesNo = (value: boolean) => (value ? dict.common.yes : dict.common.no);
  const legalId = exhibitor.legal_id
    ? `${exhibitor.legal_id}${exhibitor.legal_id_valid ? "" : ` (${t.legalIdInvalid})`}`
    : "";
  const address = [exhibitor.address, [exhibitor.postal_code, exhibitor.city].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${registration.fair_id}/exhibitors`}>
        {`${t.backToFair} · ${localized(fair.name, locale)}`}
      </BackLink>
      <PageTitle intro={dict.enums.registrationStatus[registration.status]}>
        {fill(t.registrationTitle, { name: exhibitor.company_name })}
      </PageTitle>

      <section aria-labelledby="contact-title">
        <SectionTitle id="contact-title">{t.contact}</SectionTitle>
        <Facts
          items={[
            [form.contactName, exhibitor.contact_name ?? ""],
            [
              form.email,
              exhibitor.email && (
                <a href={`mailto:${exhibitor.email}`} className="text-primary underline">
                  {exhibitor.email}
                </a>
              ),
            ],
            [
              form.phone,
              exhibitor.phone && (
                <a href={`tel:${exhibitor.phone}`} className="text-primary underline">
                  {exhibitor.phone}
                </a>
              ),
            ],
            [form.address, address],
            [form.legalId, legalId],
            [form.activityCategory, dict.enums.activity[exhibitor.activity_category]],
          ]}
        />
      </section>

      <section aria-labelledby="request-title" className="mt-12">
        <SectionTitle id="request-title">{t.request}</SectionTitle>
        <Facts
          items={[
            [t.products, registration.products ?? ""],
            [t.meters, formatNumber(registration.linear_meters, locale)],
            [t.gazebo, yesNo(registration.needs_gazebo)],
            [
              t.electricity,
              registration.needs_electricity && registration.electricity_voltage
                ? `${dict.common.yes} · ${registration.electricity_voltage} V`
                : yesNo(registration.needs_electricity),
            ],
            [
              t.demonstration,
              registration.does_demonstration
                ? (registration.demonstration_description ?? dict.common.yes)
                : dict.common.no,
            ],
            [t.fee, registration.fee_amount ? formatMoney(registration.fee_amount, locale) : ""],
          ]}
        />
      </section>

      <section aria-labelledby="documents-title" className="mt-12 space-y-6">
        <SectionTitle id="documents-title">{t.documents}</SectionTitle>
        {missingDocLabels.length > 0 ? (
          <Notice tone="info">
            <p className="font-semibold">{t.missingDocsTitle} :</p>
            <ul className="mt-1 list-disc pl-6">
              {missingDocLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          </Notice>
        ) : (
          <Notice tone="success">{t.allRequiredDocsPresent}</Notice>
        )}

        {documents.length === 0 ? (
          <p className="text-lg">{t.noDocuments}</p>
        ) : (
          <ul className="space-y-4">
            {documents.map((document) => {
              const label = typeLabels.get(document.document_type_id) ?? "";
              const isValidated = document.validated_at !== null;
              return (
                <li key={document.id}>
                  <DetailCard
                    title={label}
                    badge={
                      isValidated ? (
                        <StatusBadge tone="success">{dict.access.documentValidated}</StatusBadge>
                      ) : (
                        <StatusBadge tone="warning">{dict.enums.registrationStatus.submitted}</StatusBadge>
                      )
                    }
                  >
                    <div className="space-y-4">
                      <p className="text-lg">
                        <a
                          href={`/api/registration-documents/${document.id}`}
                          className="font-semibold text-primary underline"
                        >
                          {fill(t.download, { name: label })}
                        </a>
                        {" · "}
                        {fill(dict.access.documentReceived, {
                          date: formatShortDate(document.uploaded_at, locale),
                        })}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <ActionButton
                          action={setDocumentValidation.bind(null, document.id, !isValidated)}
                          label={isValidated ? t.unvalidateDocument : t.validateDocument}
                          pendingLabel={dict.common.sending}
                          doneMessage={t.documentUpdated}
                          errors={dict.errors}
                          errorTitle={dict.common.errorSummary}
                          variant={isValidated ? "secondary" : "primary"}
                        />
                        <ActionButton
                          action={refuseDocument.bind(null, document.id)}
                          label={t.refuseDocument}
                          pendingLabel={dict.common.sending}
                          doneMessage={t.documentRefused}
                          errors={dict.errors}
                          errorTitle={dict.common.errorSummary}
                          variant="secondary"
                        />
                      </div>
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="missing-title" className="mt-12">
        <SectionTitle id="missing-title">{t.requestMissingTitle}</SectionTitle>
        <RequestMissingForm
          action={requestMissingItems.bind(null, registration.id, locale)}
          missingDocLabels={missingDocLabels}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </section>

      <section aria-labelledby="stand-title" className="mt-12">
        <SectionTitle id="stand-title">{t.standAssignmentTitle}</SectionTitle>
        <StandAssignmentPanel
          standStatus={registration.stand_status}
          currentStandId={registration.stand_id}
          currentStandLabel={currentStandLabel}
          suggestions={suggestions}
          standOptions={standOptions}
          locale={locale}
          dict={dict}
          onSuggest={suggestStandForRegistration.bind(null, registration.id)}
          onConfirm={confirmStandForRegistration.bind(null, registration.id, locale)}
          onUnassign={unassignStand.bind(null, registration.id)}
        />
      </section>

      <section aria-labelledby="manage-title" className="mt-12 space-y-6">
        <SectionTitle id="manage-title">{t.manageTitle}</SectionTitle>
        {registration.status !== "to_call_back" && (
          <ActionButton
            action={markCallBack.bind(null, registration.id)}
            label={t.markCallBackButton}
            pendingLabel={dict.common.sending}
            doneMessage={t.markCallBackDone}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
            variant="secondary"
          />
        )}
        <FollowUpForm
          action={updateFollowUp.bind(null, registration.id)}
          status={registration.status}
          notes={registration.notes ?? ""}
          statuses={registrationStatuses.map((value) => ({
            value,
            label: dict.enums.registrationStatus[value],
          }))}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </section>
    </>
  );
}

export default async function RegistrationFilePage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <RegistrationFile {...props} />
    </Suspense>
  );
}
