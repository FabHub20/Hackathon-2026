import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection } from "@/components/dashboard/shell";
import { QuestionsEditor } from "@/components/dashboard/surveys/questions-editor";
import { SurveyForm } from "@/components/dashboard/surveys/survey-form";
import { ButtonLink } from "@/components/ui/button";
import { api } from "@/lib/api/client";
import { questionsWithOptions } from "@/lib/api/survey-data";
import { surveyStatuses } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, localized } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { updateSurvey } from "../actions";
import { addOption, deleteOption, deleteQuestion, saveQuestion } from "../question-actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/[surveyId]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.settingsTitle };
}

async function Survey({ params }: Props) {
  const [{ id, surveyId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const [surveyResponse, questions] = await Promise.all([
    api.GET("/api/v1/surveys/{item_id}", { headers, params: { path: { item_id: surveyId } } }),
    questionsWithOptions({ kind: "survey", id: surveyId }, headers, locale),
  ]);
  const survey = expectData(surveyResponse, locale);
  const title = localized(survey.title, locale);
  const base = `/${locale}/dashboard/fairs/${id}/surveys`;

  return (
    <>
      <BackLink href={base}>{t.backToSurveys}</BackLink>
      <DashboardSection
        id="survey-settings"
        title={fill(t.manage, { title })}
        action={
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={`${base}/${surveyId}/qr`} variant="secondary">
              {t.qrCode}
            </ButtonLink>
            <ButtonLink href={`${base}/${surveyId}/results`} variant="secondary">
              {t.results}
            </ButtonLink>
          </div>
        }
      >
        <SurveyForm
          action={updateSurvey.bind(null, surveyId)}
          survey={survey}
          statuses={surveyStatuses.map((value) => ({ value, label: dict.enums.surveyStatus[value] }))}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      </DashboardSection>
      <DashboardSection id="survey-questions" title={t.questionsTitle}>
        <QuestionsEditor
          questions={questions}
          onSave={saveQuestion.bind(null, { kind: "survey", id: surveyId })}
          onDelete={deleteQuestion}
          onAddOption={addOption}
          onDeleteOption={deleteOption}
          locale={locale}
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

export default async function SurveyPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Survey {...props} />
    </Suspense>
  );
}
