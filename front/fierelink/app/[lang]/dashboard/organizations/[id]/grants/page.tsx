import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { type Column, DataTable } from "@/components/dashboard/data-table";
import { DashboardSection, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ApplicationForm } from "@/components/grants/application-form";
import { FunderManager } from "@/components/grants/funder-manager";
import { GrantCallManager } from "@/components/grants/grant-call-manager";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import type { Schemas } from "@/lib/api/types";
import { funderTypes } from "@/lib/enums";
import { applicationTone } from "@/lib/grant-status";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { formatMoney, formatShortDate, localized } from "@/lib/i18n/format";
import { recordTexts } from "@/lib/record-texts";
import { requireUser } from "@/lib/session";

import {
  createFunder,
  createGrantApplication,
  createGrantCall,
  deleteFunder,
  deleteGrantCall,
  updateFunder,
  updateGrantCall,
} from "../actions";
import { applicationLabels, loadGrantContext } from "./context";

type Props = PageProps<"/[lang]/dashboard/organizations/[id]/grants">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).grants.title };
}

async function Grants({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.grants;
  const { headers } = await requireUser(locale);
  const context = await loadGrantContext(id, locale, headers, dict);
  const applications = await listAll(locale, (query) =>
    api.GET("/api/v1/organizations/{parent_id}/grant-applications", {
      headers,
      params: { path: { parent_id: id }, query },
    }),
  );
  const { funders, calls, fairs, documentTypes } = context;
  const funderName = new Map(funders.map((funder) => [funder.id, funder.name]));
  const callById = new Map(calls.map((call) => [call.id, call]));
  const fairName = new Map(fairs.map((fair) => [fair.id, localized(fair.name, locale)]));
  const base = `/${locale}/dashboard/organizations/${id}/grants`;
  const money = (value: string | null) => (value ? formatMoney(value, locale) : "—");

  const columns: Column<Schemas["GrantApplicationRead"]>[] = [
    {
      key: "funder",
      header: t.funder,
      isRowHeader: true,
      cell: (application) => (
        <Link href={`${base}/${application.id}`} className="text-primary underline">
          {funderName.get(application.funder_id)}
          {application.grant_call_id && ` — ${callById.get(application.grant_call_id)?.title ?? ""}`}
        </Link>
      ),
    },
    {
      key: "fair",
      header: t.fair,
      cell: (application) =>
        application.fair_id ? fairName.get(application.fair_id) : t.wholeActivity,
    },
    {
      key: "status",
      header: t.status,
      cell: (application) => (
        <StatusBadge tone={applicationTone[application.status]}>
          {dict.enums.grantApplicationStatus[application.status]}
        </StatusBadge>
      ),
    },
    {
      key: "deadline",
      header: t.deadline,
      cell: (application) => {
        const deadline = application.grant_call_id
          ? callById.get(application.grant_call_id)?.deadline
          : undefined;
        return deadline ? formatShortDate(deadline, locale) : "—";
      },
    },
    { key: "requested", header: t.amountRequested, cell: (a) => money(a.amount_requested) },
    { key: "granted", header: t.amountGranted, cell: (a) => money(a.amount_granted) },
  ];

  const typeOptions = documentTypes.map((type) => ({
    value: type.id,
    label: localized(type.label, locale),
  }));

  return (
    <>
      <DashboardSection id="applications" title={t.applicationsTitle} intro={t.applicationsIntro}>
        {applications.length === 0 ? (
          <EmptyState message={t.noApplications} />
        ) : (
          <DataTable
            id="applications-table"
            caption={t.applicationsTitle}
            columns={columns}
            rows={applications}
            rowKey={(application) => application.id}
          />
        )}
        <div className="mt-8">
          <h3 className="mb-4 text-xl font-bold text-text-dark">{t.newApplication}</h3>
          {funders.length === 0 ? (
            <EmptyState message={t.funderFirst} />
          ) : (
            <ApplicationForm
              action={createGrantApplication.bind(null, id, locale)}
              {...context.formOptions}
              labels={applicationLabels(dict)}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
              submitLabel={t.createApplication}
              pendingLabel={dict.common.sending}
            />
          )}
        </div>
      </DashboardSection>

      <DashboardSection id="funders" title={t.fundersTitle} intro={t.fundersIntro}>
        <FunderManager
          funders={funders}
          types={funderTypes.map((value) => ({ value, label: dict.enums.funderType[value] }))}
          onCreate={createFunder.bind(null, id)}
          onUpdate={updateFunder}
          onDelete={deleteFunder}
          labels={{
            name: t.funderName,
            type: t.funderType,
            contact: t.funderContact,
            portalUrl: t.portalUrl,
            optional: dict.common.optional,
            newTab: dict.common.newTab,
          }}
          texts={recordTexts(dict, {
            empty: t.noFunders,
            add: t.addFunder,
            editTitle: t.editFunder,
            saved: t.funderSaved,
            deleted: t.funderDeleted,
          })}
          errors={dict.errors}
        />
      </DashboardSection>

      {funders.length > 0 && (
        <DashboardSection id="calls" title={t.callsTitle} intro={t.callsIntro}>
          <div className="space-y-10">
            {funders.map((funder) => {
              const own = calls.filter((call) => call.funder_id === funder.id);
              return (
                <section key={funder.id} aria-labelledby={`calls-${funder.id}`}>
                  <h3 id={`calls-${funder.id}`} className="mb-4 text-xl font-bold text-text-dark">
                    {funder.name}
                  </h3>
                  <GrantCallManager
                    funderId={funder.id}
                    calls={own}
                    documentTypes={typeOptions}
                    onCreate={createGrantCall.bind(null, funder.id)}
                    onUpdate={updateGrantCall}
                    onDelete={deleteGrantCall}
                    formatDay={Object.fromEntries(
                      own.map((call) => [call.id, call.deadline ? formatShortDate(call.deadline, locale) : ""]),
                    )}
                    formatAmount={Object.fromEntries(
                      own.map((call) => [call.id, call.max_amount ? formatMoney(call.max_amount, locale) : ""]),
                    )}
                    labels={{
                      title: t.callTitle,
                      opensAt: t.opensAt,
                      deadline: t.deadline,
                      maxAmount: t.maxAmount,
                      requiredDocuments: t.requiredDocuments,
                      requiredDocumentsHint: t.requiredDocumentsHint,
                      notes: t.notes,
                      optional: dict.common.optional,
                      noDocumentTypes: t.noDocumentTypes,
                    }}
                    texts={recordTexts(dict, {
                      empty: t.noCalls,
                      add: t.addCall,
                      editTitle: t.editCall,
                      saved: t.callSaved,
                      deleted: t.callDeleted,
                    })}
                    errors={dict.errors}
                  />
                </section>
              );
            })}
          </div>
        </DashboardSection>
      )}
    </>
  );
}

export default async function GrantsPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Grants {...props} />
    </Suspense>
  );
}
