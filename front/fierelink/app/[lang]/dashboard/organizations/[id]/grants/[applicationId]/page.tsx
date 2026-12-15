import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { ApplicationForm } from "@/components/grants/application-form";
import { AttachDocumentForm } from "@/components/grants/attach-document-form";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { expired } from "@/lib/document-expiry";
import { applicationTone } from "@/lib/grant-status";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import {
  attachOrganizationDocument,
  deleteGrantApplication,
  detachApplicationDocument,
  updateGrantApplication,
  uploadApplicationDocument,
} from "../../actions";
import { applicationLabels, loadGrantContext } from "../context";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/grants/[applicationId]">;

const documentFiles = "application/pdf,image/png,image/jpeg,image/webp";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).grants.applicationTitle };
}

async function Application({ params }: Props) {
  const [{ id, applicationId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.grants;
  const { headers } = await requireUser(locale);
  const application = expectData(
    await api.GET("/api/v1/grant-applications/{item_id}", {
      headers,
      params: { path: { item_id: applicationId } },
    }),
    locale,
  );
  const [context, attached, organizationDocuments] = await Promise.all([
    loadGrantContext(id, locale, headers, dict),
    listAll(locale, (query) =>
      api.GET("/api/v1/grant-applications/{parent_id}/grant-application-documents", {
        headers,
        params: { path: { parent_id: applicationId }, query },
      }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/organization-documents", {
        headers,
        params: { path: { parent_id: id }, query },
      }),
    ),
  ]);
  const funder = context.funders.find((candidate) => candidate.id === application.funder_id);
  const call = context.calls.find((candidate) => candidate.id === application.grant_call_id);
  const typeLabel = new Map(context.documentTypes.map((type) => [type.id, localized(type.label, locale)]));
  const attachedTypes = new Set(attached.map((document) => document.document_type_id));
  const required = call?.required_document_type_ids ?? [];
  const missing = required.filter((typeId) => !attachedTypes.has(typeId));
  const base = `/${locale}/dashboard/organizations/${id}`;
  const title = [funder?.name, call?.title].filter(Boolean).join(" — ");

  return (
    <>
      <BackLink href={`${base}/grants`}>{t.backToGrants}</BackLink>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-bold text-text-dark">{title}</h2>
        <StatusBadge tone={applicationTone[application.status]}>
          {dict.enums.grantApplicationStatus[application.status]}
        </StatusBadge>
      </div>

      <DashboardSection id="checklist" title={t.checklistTitle} intro={t.checklistIntro}>
        {required.length === 0 ? (
          <EmptyState message={call ? t.noRequiredDocuments : t.noCallChosen} />
        ) : (
          <ul className="space-y-3 text-lg">
            {required.map((typeId) => (
              <li key={typeId} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-secondary p-4">
                <span className="font-semibold">{typeLabel.get(typeId) ?? "?"}</span>
                {attachedTypes.has(typeId) ? (
                  <StatusBadge tone="success">{t.documentPresent}</StatusBadge>
                ) : (
                  <StatusBadge tone="danger">{t.documentMissing}</StatusBadge>
                )}
              </li>
            ))}
          </ul>
        )}
        {missing.length === 0 && required.length > 0 && <p className="mt-4 text-lg font-semibold">{t.allDocumentsReady}</p>}
        {application.fair_id && (
          <div className="mt-6">
            <ButtonLink href={`/${locale}/dashboard/fairs/${application.fair_id}/report`} variant="secondary">
              {t.openReport}
            </ButtonLink>
          </div>
        )}
      </DashboardSection>

      <DashboardSection id="attached" title={t.attachedTitle}>
        {attached.length === 0 ? (
          <EmptyState message={t.noAttached} />
        ) : (
          <ul className="space-y-4">
            {attached.map((document) => (
              <li key={document.id}>
                <DetailCard
                  title={typeLabel.get(document.document_type_id) ?? "?"}
                  badge={
                    <StatusBadge>{document.organization_document_id ? t.reusedDocument : t.specificDocument}</StatusBadge>
                  }
                  actions={
                    <>
                      <a
                        href={`/api/grant-application-documents/${document.id}`}
                        className="inline-flex min-h-12 items-center text-lg font-semibold text-primary underline"
                      >
                        {fill(t.downloadDocument, { name: typeLabel.get(document.document_type_id) ?? "" })}
                      </a>
                      <ActionButton
                        action={detachApplicationDocument.bind(null, document.id)}
                        label={t.detach}
                        pendingLabel={dict.common.sending}
                        errors={dict.errors}
                        errorTitle={dict.common.errorSummary}
                        variant="secondary"
                      />
                    </>
                  }
                >
                  <p className="text-base">{fill(t.addedOn, { date: formatShortDate(document.created_at, locale) })}</p>
                </DetailCard>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <DetailCard title={t.attachTitle}>
            {organizationDocuments.length === 0 ? (
              <p className="text-lg">{t.noOrganizationDocuments}</p>
            ) : (
              <AttachDocumentForm
                action={attachOrganizationDocument.bind(null, applicationId)}
                documents={organizationDocuments.map((document) => ({
                  value: `${document.document_type_id}:${document.id}`,
                  label: [
                    typeLabel.get(document.document_type_id) ?? "?",
                    document.expires_at &&
                      fill(expired(document.expires_at) ? t.expiredOn : t.validUntil, {
                        date: formatShortDate(document.expires_at, locale),
                      }),
                  ]
                    .filter(Boolean)
                    .join(" — "),
                }))}
                label={t.organizationDocument}
                hint={t.attachHint}
                submitLabel={t.attach}
                doneMessage={t.attached}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
                pendingLabel={dict.common.sending}
              />
            )}
          </DetailCard>
          <DetailCard title={t.uploadSpecificTitle}>
            {context.documentTypes.length === 0 ? (
              <p className="text-lg">{t.noDocumentTypes}</p>
            ) : (
              <UploadForm
                action={uploadApplicationDocument.bind(null, applicationId)}
                fileId="application-file"
                fileLabel={dict.access.file}
                fileHint={dict.access.fileHint}
                accept={documentFiles}
                submitLabel={t.uploadSpecific}
                pendingLabel={dict.common.sending}
                doneMessage={t.attached}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
                documentType={{
                  label: t.documentType,
                  options: context.documentTypes.map((type) => ({
                    value: type.id,
                    label: localized(type.label, locale),
                  })),
                  optional: dict.common.optional,
                }}
              />
            )}
          </DetailCard>
        </div>
      </DashboardSection>

      <DashboardSection id="follow-up" title={t.followUpTitle}>
        <ApplicationForm
          action={updateGrantApplication.bind(null, applicationId)}
          application={application}
          {...context.formOptions}
          labels={applicationLabels(dict)}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={dict.common.save}
          pendingLabel={dict.common.sending}
          doneMessage={t.applicationSaved}
        />
      </DashboardSection>

      <DashboardSection id="danger" title={t.deleteTitle} intro={t.deleteIntro}>
        <ConfirmActionButton
          action={deleteGrantApplication.bind(null, id, locale, applicationId)}
          label={t.deleteApplication}
          question={t.deleteQuestion}
          confirmLabel={dict.records.confirmDelete}
          cancelLabel={dict.records.cancel}
          pendingLabel={dict.common.sending}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
        />
      </DashboardSection>
    </>
  );
}

export default async function ApplicationPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Application {...props} />
    </Suspense>
  );
}
