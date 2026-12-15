import type { Metadata } from "next";
import { Suspense } from "react";

import { PageTitle } from "@/components/page-title";
import { SurveyWizard } from "@/components/survey/survey-wizard";
import { Notice } from "@/components/ui/notice";
import { api } from "@/lib/api/client";
import { surveyChannels } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { localized } from "@/lib/i18n/format";

import { sendSurvey } from "./actions";

type Props = PageProps<"/[lang]/surveys/[slug]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).survey.title };
}

async function Content({ params, searchParams }: Props) {
  const [{ slug }, query, locale, dict] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getDictionary(),
  ]);
  const t = dict.survey;
  const { data: survey, response } = await api.GET("/api/v1/public/surveys/{slug}", {
    params: { path: { slug } },
  });
  // Drafts, closed surveys and unknown addresses look the same to visitors.
  if (response.status === 404) {
    return (
      <>
        <PageTitle>{t.title}</PageTitle>
        <Notice title={t.closedTitle}>{t.closedText}</Notice>
      </>
    );
  }
  if (!survey) throw new Error(`Survey request failed with status ${response.status}`);
  // QR codes and volunteers' tablets open the survey with ?channel=qr_code or volunteer_tablet.
  const channel = surveyChannels.find((known) => known === query.channel) ?? "link";
  return (
    <>
      <PageTitle intro={localized(survey.fair.name, locale)}>{localized(survey.title, locale) || t.title}</PageTitle>
      <SurveyWizard
        slug={survey.public_slug}
        steps={survey.questions.map((question) => ({
          id: question.id,
          type: question.type,
          label: localized(question.label, locale),
          help: localized(question.help_text, locale),
          required: question.required,
          options: question.options.map((option) => ({
            value: option.id,
            label: localized(option.label, locale),
          })),
        }))}
        sharedDevice={channel === "volunteer_tablet"}
        send={sendSurvey.bind(null, survey.public_slug, locale, channel)}
        t={t}
        common={dict.common}
        errors={dict.errors}
      />
    </>
  );
}

export default async function SurveyPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Content {...props} />
    </Suspense>
  );
}
