import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection } from "@/components/dashboard/shell";
import { TemplatesManager } from "@/components/dashboard/surveys/templates-manager";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { expectData, requireUser } from "@/lib/session";

import { deleteTemplate, saveTemplate } from "../actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/templates">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.templatesTitle };
}

async function Templates({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const fair = expectData(
    await api.GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } }),
    locale,
  );
  const templates = await allPages(async (limit, offset) =>
    expectData(
      await api.GET("/api/v1/organizations/{parent_id}/survey-templates", {
        headers,
        params: { path: { parent_id: fair.organization_id }, query: { limit, offset } },
      }),
      locale,
    ),
  );
  const base = `/${locale}/dashboard/fairs/${id}/surveys`;

  return (
    <>
      <BackLink href={base}>{t.backToSurveys}</BackLink>
      <DashboardSection id="survey-templates" title={t.templatesTitle} intro={t.templatesIntro}>
        <TemplatesManager
          templates={templates}
          baseHref={`${base}/templates`}
          onSave={saveTemplate.bind(null, fair.organization_id)}
          onDelete={deleteTemplate}
          dict={{
            surveysAdmin: t,
            common: dict.common,
            enums: dict.enums,
            dashboard: dict.dashboard,
            errors: dict.errors,
          }}
        />
      </DashboardSection>
    </>
  );
}

export default async function SurveyTemplatesPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Templates {...props} />
    </Suspense>
  );
}
