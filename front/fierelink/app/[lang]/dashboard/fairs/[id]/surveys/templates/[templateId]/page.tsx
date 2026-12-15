import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/back-link";
import { DashboardSection } from "@/components/dashboard/shell";
import { QuestionsEditor } from "@/components/dashboard/surveys/questions-editor";
import { api } from "@/lib/api/client";
import { questionsWithOptions } from "@/lib/api/survey-data";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { expectData, requireUser } from "@/lib/session";

import { addOption, deleteOption, deleteQuestion, saveQuestion } from "../../question-actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/surveys/templates/[templateId]">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).surveysAdmin.editTemplate };
}

async function Template({ params }: Props) {
  const [{ id, templateId }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.surveysAdmin;
  const { headers } = await requireUser(locale);
  const [templateResponse, questions] = await Promise.all([
    api.GET("/api/v1/survey-templates/{item_id}", { headers, params: { path: { item_id: templateId } } }),
    questionsWithOptions({ kind: "template", id: templateId }, headers, locale),
  ]);
  const template = expectData(templateResponse, locale);

  return (
    <>
      <BackLink href={`/${locale}/dashboard/fairs/${id}/surveys/templates`}>{t.templatesTitle}</BackLink>
      <DashboardSection
        id="template-questions"
        title={`${template.name} · ${t.questionsTitle}`}
        intro={template.description ?? undefined}
      >
        <QuestionsEditor
          questions={questions}
          onSave={saveQuestion.bind(null, { kind: "template", id: templateId })}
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

export default async function SurveyTemplatePage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Template {...props} />
    </Suspense>
  );
}
