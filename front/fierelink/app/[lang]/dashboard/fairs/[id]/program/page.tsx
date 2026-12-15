import type { Metadata } from "next";
import { Suspense } from "react";

import { ProgramManager } from "@/components/dashboard/program/program-manager";
import { DashboardSection, DetailCard, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import { Notice } from "@/components/ui/notice";
import { api } from "@/lib/api/client";
import { zoneOptions } from "@/lib/api/fair-data";
import { allPages } from "@/lib/api/pages";
import { programCategories } from "@/lib/enums";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { fill, formatDate } from "@/lib/i18n/format";
import { expectData, requireUser } from "@/lib/session";

import { deleteProgramEvent, saveProgramEvent, setProgramPublished } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/program">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).program.title };
}

async function ProgramEditor({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.program;
  const { headers } = await requireUser(locale);
  const [fair, events, zones] = await Promise.all([
    api
      .GET("/api/v1/fairs/{item_id}", { headers, params: { path: { item_id: id } } })
      .then((result) => expectData(result, locale)),
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/program-events", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    zoneOptions(id, headers, locale),
  ]);
  const published = fair.program_published_at;

  return (
    <>
      <DashboardSection id="program-publication" title={t.publicationTitle} intro={t.intro}>
        <DetailCard
          badge={
            <StatusBadge tone={published ? "success" : "warning"}>
              {published ? fill(t.published, { date: formatDate(published, locale) }) : t.notPublished}
            </StatusBadge>
          }
        >
          <div className="space-y-4">
            {fair.status === "draft" && <Notice>{t.draftFairNotice}</Notice>}
            <ActionButton
              action={setProgramPublished.bind(null, id, !published)}
              label={published ? t.unpublish : t.publish}
              pendingLabel={dict.common.sending}
              doneMessage={published ? t.publishedDone : t.unpublishedDone}
              errors={dict.errors}
              errorTitle={dict.common.errorSummary}
              variant={published ? "secondary" : "primary"}
            />
          </div>
        </DetailCard>
      </DashboardSection>

      <DashboardSection id="program-events" title={t.eventsTitle} intro={fill(t.summary, { count: events.length })}>
        <ProgramManager
          events={events}
          zones={zones}
          categories={programCategories.map((value) => ({
            value,
            label: dict.enums.programCategory[value],
          }))}
          defaultStart={`${fair.start_date}T10:00`}
          onSave={saveProgramEvent.bind(null, id)}
          onDelete={deleteProgramEvent}
          locale={locale}
          dict={{
            program: t,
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

export default async function FairProgramPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <ProgramEditor {...props} />
    </Suspense>
  );
}
