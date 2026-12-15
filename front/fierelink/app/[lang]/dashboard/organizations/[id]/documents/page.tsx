import type { Metadata } from "next";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { UploadForm } from "@/components/forms/upload-form";
import { DocumentTypeManager } from "@/components/grants/document-type-manager";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import type { Schemas } from "@/lib/api/types";
import { expired, expiringSoon } from "@/lib/document-expiry";
import { documentScopes } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate, localized } from "@/lib/i18n/format";
import { recordTexts } from "@/lib/record-texts";
import { requireUser } from "@/lib/session";

import {
  createDocumentType,
  deleteDocumentType,
  deleteOrganizationDocument,
  updateDocumentType,
  uploadOrganizationDocument,
} from "../actions";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/documents">;

const documentFiles = "application/pdf,image/png,image/jpeg,image/webp";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).documents.title };
}

async function Documents({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.documents;
  const { headers } = await requireUser(locale);
  const path = { parent_id: id };
  const [types, documents] = await Promise.all([
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/document-types", { headers, params: { path, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/organization-documents", {
        headers,
        params: { path, query },
      }),
    ),
  ]);
  const typeLabel = new Map(types.map((type) => [type.id, localized(type.label, locale)]));
  const ownTypes = types.filter((type) => type.applies_to !== "exhibitor");

  const columns: Column<Schemas["OrganizationDocumentRead"]>[] = [
    {
      key: "type",
      header: t.type,
      isRowHeader: true,
      cell: (document) => typeLabel.get(document.document_type_id) ?? "?",
    },
    { key: "uploaded", header: t.uploadedOn, cell: (document) => formatShortDate(document.created_at, locale) },
    {
      key: "expiry",
      header: t.validity,
      cell: (document) =>
        !document.expires_at ? (
          t.noExpiry
        ) : expired(document.expires_at) ? (
          <StatusBadge tone="danger">{fill(t.expiredOn, { date: formatShortDate(document.expires_at, locale) })}</StatusBadge>
        ) : expiringSoon(document.expires_at) ? (
          <StatusBadge tone="warning">{fill(t.expiresOn, { date: formatShortDate(document.expires_at, locale) })}</StatusBadge>
        ) : (
          fill(t.validUntil, { date: formatShortDate(document.expires_at, locale) })
        ),
    },
    {
      key: "actions",
      header: dict.dashboard.actions,
      cell: (document) => {
        const name = typeLabel.get(document.document_type_id) ?? "";
        return (
          <div className="flex flex-wrap items-center gap-3">
            <a href={`/api/organization-documents/${document.id}`} className="font-semibold text-primary underline">
              {fill(t.download, { name })}
            </a>
            <ConfirmActionButton
              action={deleteOrganizationDocument.bind(null, document.id)}
              label={dict.records.delete}
              accessibleLabel={`${dict.records.delete} : ${name}`}
              question={fill(dict.records.deleteQuestion, { name })}
              confirmLabel={dict.records.confirmDelete}
              cancelLabel={dict.records.cancel}
              pendingLabel={dict.common.sending}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
            />
          </div>
        );
      },
    },
  ];

  return (
    <>
      <DashboardSection id="organization-documents" title={t.title} intro={t.intro}>
        {documents.length === 0 ? (
          <EmptyState message={t.empty} />
        ) : (
          <DataTable
            id="organization-documents-table"
            caption={t.title}
            columns={columns}
            rows={documents}
            rowKey={(document) => document.id}
          />
        )}
        <div className="mt-8">
          <DetailCard title={t.uploadTitle}>
            {ownTypes.length === 0 ? (
              <p className="text-lg">{t.typeFirst}</p>
            ) : (
              <UploadForm
                action={uploadOrganizationDocument.bind(null, id)}
                fileId="organization-document-file"
                fileLabel={dict.access.file}
                fileHint={dict.access.fileHint}
                accept={documentFiles}
                submitLabel={t.upload}
                pendingLabel={dict.common.sending}
                doneMessage={t.uploaded}
                errors={dict.errors}
                errorTitle={dict.common.errorSummary}
                documentType={{
                  label: t.type,
                  options: ownTypes.map((type) => ({ value: type.id, label: localized(type.label, locale) })),
                  expiresLabel: dict.access.expiresAt,
                  expiresHint: dict.access.expiresAtHint,
                  optional: dict.common.optional,
                }}
              />
            )}
          </DetailCard>
        </div>
      </DashboardSection>

      <DashboardSection id="document-types" title={t.typesTitle} intro={t.typesIntro}>
        <DocumentTypeManager
          types={types}
          scopes={documentScopes.map((value) => ({ value, label: dict.enums.documentScope[value] }))}
          onCreate={createDocumentType.bind(null, id)}
          onUpdate={updateDocumentType}
          onDelete={deleteDocumentType}
          locale={locale}
          labels={{
            code: t.code,
            codeHint: t.codeHint,
            labelFr: t.labelFr,
            labelIt: t.labelIt,
            labelCo: t.labelCo,
            appliesTo: t.appliesTo,
            required: t.required,
            hasExpiry: t.hasExpiry,
            optional: dict.common.optional,
          }}
          texts={recordTexts(dict, {
            empty: t.noTypes,
            add: t.addType,
            editTitle: t.editType,
            saved: t.typeSaved,
            deleted: t.typeDeleted,
          })}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function DocumentsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Documents {...props} />
    </Suspense>
  );
}
