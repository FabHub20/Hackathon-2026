import type { Metadata } from "next";
import { Suspense } from "react";

import { AssistantPanel } from "@/components/assistant/assistant-panel";
import { DashboardSection } from "@/components/dashboard/shell";
import { Notice } from "@/components/ui/notice";
import { api } from "@/lib/api/client";
import { assistantTasks, locales } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { requireUser } from "@/lib/session";

import { draftWithAssistant } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/assistant">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).assistant.title };
}

async function Assistant({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.assistant;
  const { headers } = await requireUser(locale);
  const { data } = await api.GET("/api/v1/assistant", { headers });

  return (
    <DashboardSection id="assistant" title={t.title} intro={t.intro}>
      {!data?.enabled ? (
        <Notice title={t.disabledTitle}>
          <p>{t.disabledText}</p>
        </Notice>
      ) : (
        <div className="space-y-6">
          <Notice>
            <p>{t.privacy}</p>
          </Notice>
          <AssistantPanel
            action={draftWithAssistant.bind(null, id)}
            tasks={assistantTasks.map((value) => ({ value, label: dict.enums.assistantTask[value] }))}
            languages={locales.map((value) => ({ value, label: dict.enums.locale[value] }))}
            defaultLanguage={locale}
            labels={{
              task: t.task,
              taskHint: t.taskHint,
              instructions: t.instructions,
              instructionsHint: t.instructionsHint,
              language: t.language,
              draft: t.draft,
              draftHint: t.draftHint,
              copy: t.copy,
              copied: t.copied,
              optional: dict.common.optional,
            }}
            errors={dict.errors}
            errorTitle={dict.common.errorSummary}
            submitLabel={t.submit}
            pendingLabel={t.pending}
          />
        </div>
      )}
    </DashboardSection>
  );
}

export default async function AssistantPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Assistant {...props} />
    </Suspense>
  );
}
