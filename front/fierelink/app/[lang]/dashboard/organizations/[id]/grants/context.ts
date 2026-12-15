import "server-only";

import type { ApplicationLabels } from "@/components/grants/application-form";
import { api } from "@/lib/api/client";
import { listAll } from "@/lib/api/lists";
import { grantApplicationStatuses } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";
import { expectData } from "@/lib/session";

type Headers = { Authorization: string };

/** Everything the grant screens choose from: funders, calls, fairs, members, document types. */
export async function loadGrantContext(
  organizationId: string,
  locale: Locale,
  headers: Headers,
  dict: Dictionary,
) {
  const path = { parent_id: organizationId };
  const [funders, fairs, documentTypes, members] = await Promise.all([
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/funders", { headers, params: { path, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/fairs", { headers, params: { path, query } }),
    ),
    listAll(locale, (query) =>
      api.GET("/api/v1/organizations/{parent_id}/document-types", { headers, params: { path, query } }),
    ),
    api
      .GET("/api/v1/organizations/{organization_id}/members", {
        headers,
        params: { path: { organization_id: organizationId } },
      })
      .then((result) => expectData(result, locale)),
  ]);
  const calls = (
    await Promise.all(
      funders.map((funder) =>
        listAll(locale, (query) =>
          api.GET("/api/v1/funders/{parent_id}/grant-calls", {
            headers,
            params: { path: { parent_id: funder.id }, query },
          }),
        ),
      ),
    )
  ).flat();
  // Grant files only use the association's own documents, not the exhibitors' ones.
  const grantDocumentTypes = documentTypes.filter((type) => type.applies_to !== "exhibitor");
  return {
    funders,
    calls,
    fairs,
    members,
    documentTypes: grantDocumentTypes,
    formOptions: {
      funders: funders.map((funder) => ({ value: funder.id, label: funder.name })),
      calls: calls.map((call) => ({ value: call.id, label: call.title, funderId: call.funder_id })),
      fairs: fairs.map((fair) => ({ value: fair.id, label: localized(fair.name, locale) })),
      statuses: grantApplicationStatuses.map((value) => ({
        value,
        label: dict.enums.grantApplicationStatus[value],
      })),
      members: members.map((member) => ({ value: member.user_id, label: member.full_name })),
    },
  };
}

export function applicationLabels(dict: Dictionary): ApplicationLabels {
  const t = dict.grants;
  return {
    legend: t.applicationLegend,
    funder: t.funder,
    call: t.call,
    noCall: t.noCall,
    fair: t.fair,
    wholeActivity: t.wholeActivity,
    status: t.status,
    amountRequested: t.amountRequested,
    amountGranted: t.amountGranted,
    submittedAt: t.submittedAt,
    decisionAt: t.decisionAt,
    paidAt: t.paidAt,
    reportDueAt: t.reportDueAt,
    responsible: t.responsible,
    nobody: t.nobody,
    datesLegend: t.datesLegend,
    optional: dict.common.optional,
  };
}
