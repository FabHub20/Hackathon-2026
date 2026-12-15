import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { DashboardSection, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { SurveyForm } from "@/components/dashboard/surveys/survey-form";
import { ActionButton } from "@/components/forms/action-button";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import type { Schemas } from "@/lib/api/types";
import { surveyStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate, formatTime, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { createSurvey, deleteSurvey } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys">;

const statusTone: Record<Schemas["SurveyStatus"], "warning" | "success" | "neutral"> = {
  draft: "warning",
  open: "success",
  closed: "neutral",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.title };
}

async function Surveys({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const [surveys, templates] = await Promise.all([
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/surveys", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/organizations/{parent_id}/survey-templates", {
          headers,
          params: { path: { parent_id: fair.organization_id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
  ]);
  const base = `/${locale}/dashboard/fairs/${id}/surveys`;

  return (
    <>
      <DashboardSection
        id="surveys-list"
        title={t.title}
        intro={t.intro}
        action={
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={`${base}/templates`} variant="secondary">
              {t.templatesLink}
            </ButtonLink>
            <ButtonLink href={`${base}/statistics`} variant="secondary">
              {t.statisticsLink}
            </ButtonLink>
          </div>
        }
      >
        {surveys.length === 0 ? (
          <EmptyState message={t.noSurveys} />
        ) : (
          <ul className="space-y-4">
            {surveys.map((survey) => {
              const title = localized(survey.title, locale);
              return (
                <li key={survey.id}>
                  <DetailCard
                    title={title}
                    badge={<StatusBadge tone={statusTone[survey.status]}>{dict.enums.surveyStatus[survey.status]}</StatusBadge>}
                  >
                    <div className="space-y-4 text-lg">
                      {(survey.opens_at || survey.closes_at) && (
                        <p>
                          {survey.opens_at && fill(t.opensOn, {
                            date: formatShortDate(survey.opens_at, locale),
                            time: formatTime(survey.opens_at, locale),
                          })}
                          {survey.opens_at && survey.closes_at && " · "}
                          {survey.closes_at && fill(t.closesOn, {
                            date: formatShortDate(survey.closes_at, locale),
                            time: formatTime(survey.closes_at, locale),
                          })}
                        </p>
                      )}
                      <ul className="flex flex-wrap gap-x-6 gap-y-2">
                        {[
                          { href: `${base}/${survey.id}`, label: fill(t.manage, { title }) },
                          { href: `${base}/${survey.id}/qr`, label: `${t.qrCode} · ${title}` },
                          { href: `${base}/${survey.id}/results`, label: `${t.results} · ${title}` },
                        ].map((link) => (
                          <li key={link.href}>
                            <Link href={link.href} className="inline-flex min-h-12 items-center text-primary underline">
                              {link.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <ActionButton
                        action={deleteSurvey.bind(null, survey.id)}
                        label={`${t.deleteSurvey} · ${title}`}
                        pendingLabel={dict.common.sending}
                        doneMessage={t.deleted}
                        errors={dict.errors}
                        errorTitle={dict.common.errorSummary}
                        variant="secondary"
                      />
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )}
      </DashboardSection>

      <DashboardSection id="survey-create" title={t.createTitle}>
        <SurveyForm
          action={createSurvey.bind(null, id)}
          survey={null}
          templates={templates.map((template) => ({ value: template.id, label: template.name }))}
          statuses={surveyStatuses.map((value) => ({ value, label: dict.enums.surveyStatus[value] }))}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>
    </>
  );
}

export default async function FairSurveysPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Surveys {...props} />
    </Suspense>
  );
}
