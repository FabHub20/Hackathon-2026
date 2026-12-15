"use client";

import { CrudForm } from "@/components/dashboard/crud-form";
import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { LocalizedFields, MissingTranslations } from "@/components/dashboard/localized-fields";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Fieldset, SelectField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import { announcementAudiences } from "@/lib/enums";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fill, formatShortDate, localized } from "@/lib/i18n/format";

type Announcement = Schemas["AnnouncementRead"];

/** News of the fair: written in several languages, then published when ready. */
export function AnnouncementsManager({
  announcements,
  onSave,
  onPublish,
  onDelete,
  locale,
  dict,
}: {
  announcements: Announcement[];
  onSave: (id: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onPublish: (id: string, published: boolean, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: Pick<Dictionary, "communication" | "common" | "enums" | "dashboard"> & { errors: ErrorMessages };
}) {
  const t = dict.communication;
  const labels = {
    title_fr: t.titleFr,
    title_it: t.titleIt,
    title_co: t.titleCo,
    body_fr: t.bodyFr,
    body_it: t.bodyIt,
    body_co: t.bodyCo,
    audience: t.audience,
  };
  const audiences = announcementAudiences.map((value) => ({
    value,
    label: dict.enums.announcementAudience[value],
  }));

  return (
    <EditableList<Announcement>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        announcements.length === 0 ? (
          <EmptyState message={t.noAnnouncements} />
        ) : (
          <ul className="space-y-4">
            {announcements.map((item) => {
              const title = localized(item.title, locale);
              const published = item.published_at !== null;
              return (
                <li key={item.id}>
                  <DetailCard
                    title={title}
                    badge={
                      <>
                        <StatusBadge tone={published ? "success" : "warning"}>
                          {item.published_at
                            ? fill(t.publishedOn, { date: formatShortDate(item.published_at, locale) })
                            : t.draft}
                        </StatusBadge>
                        <StatusBadge>{dict.enums.announcementAudience[item.audience]}</StatusBadge>
                      </>
                    }
                    actions={
                      <ItemActions
                        name={title}
                        onEdit={() => edit(item)}
                        deleteAction={onDelete.bind(null, item.id)}
                        labels={{
                          edit: dict.dashboard.edit,
                          delete: dict.dashboard.delete,
                          deleted: t.announcementDeleted,
                          sending: dict.common.sending,
                          errorSummary: dict.common.errorSummary,
                        }}
                        errors={dict.errors}
                      />
                    }
                  >
                    <div className="space-y-3 text-lg">
                      <p className="whitespace-pre-line">{localized(item.body, locale)}</p>
                      <MissingTranslations value={item.title} template={dict.common.translationsMissing} />
                      <ActionButton
                        action={onPublish.bind(null, item.id, !published)}
                        label={`${published ? t.unpublish : t.publish} · ${title}`}
                        pendingLabel={dict.common.sending}
                        doneMessage={published ? t.announcementPublished : t.announcementUnpublished}
                        errors={dict.errors}
                        errorTitle={dict.common.errorSummary}
                        variant={published ? "secondary" : "primary"}
                      />
                    </div>
                  </DetailCard>
                </li>
              );
            })}
          </ul>
        )
      }
      renderForm={(editing, cancel, formKey) => (
        <CrudForm
          key={formKey}
          action={onSave.bind(null, editing?.id ?? null)}
          labels={labels}
          targets={Object.fromEntries(Object.keys(labels).map((name) => [name, `announcement_${name}`]))}
          errors={dict.errors}
          errorTitle={dict.common.errorSummary}
          submitLabel={editing ? dict.common.save : t.addAnnouncement}
          pendingLabel={dict.common.sending}
          doneMessage={t.announcementSaved}
          extraActions={cancel}
          resetOnSuccess={!editing}
        >
          {(field) => (
            <Fieldset legend={editing ? t.editAnnouncement : t.addAnnouncement}>
              <LocalizedFields
                prefix="title"
                idPrefix="announcement_title"
                labels={{ fr: t.titleFr, it: t.titleIt, co: t.titleCo }}
                values={editing?.title}
                optionalLabel={dict.common.optional}
                field={field}
              />
              <LocalizedFields
                prefix="body"
                idPrefix="announcement_body"
                labels={{ fr: t.bodyFr, it: t.bodyIt, co: t.bodyCo }}
                values={editing?.body}
                multiline
                optionalLabel={dict.common.optional}
                field={field}
              />
              <SelectField
                name="audience"
                id="announcement_audience"
                label={t.audience}
                options={audiences}
                defaultValue={editing?.audience ?? "public"}
                error={field("audience")}
              />
            </Fieldset>
          )}
        </CrudForm>
      )}
    />
  );
}
