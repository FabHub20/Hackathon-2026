"use client";

import { EditableList, ItemActions } from "@/components/dashboard/editable-list";
import { MissingTranslations } from "@/components/dashboard/localized-fields";
import { ProgramEventForm } from "@/components/dashboard/program/program-event-form";
import { DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import type { Option } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { formatDate, formatTime, localized } from "@/lib/i18n/format";

type Event = Schemas["ProgramEventRead"];

/** The fair's events by day, each one editable, with the form to add or change one. */
export function ProgramManager({
  events,
  zones,
  categories,
  defaultStart,
  onSave,
  onDelete,
  locale,
  dict,
}: {
  events: Event[];
  zones: Option[];
  categories: Option[];
  defaultStart: string;
  onSave: (eventId: string | null, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (eventId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  locale: Locale;
  dict: Pick<Dictionary, "program" | "common" | "enums" | "dashboard"> & { errors: ErrorMessages };
}) {
  const t = dict.program;
  const zoneNames = new Map(zones.map((zone) => [zone.value, zone.label]));
  const days = new Map<string, Event[]>();
  for (const event of [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const day = formatDate(event.starts_at, locale);
    days.set(day, [...(days.get(day) ?? []), event]);
  }
  const actionLabels = {
    edit: dict.dashboard.edit,
    delete: dict.dashboard.delete,
    deleted: t.deleted,
    sending: dict.common.sending,
    errorSummary: dict.common.errorSummary,
  };

  return (
    <EditableList<Event>
      cancelLabel={dict.dashboard.cancel}
      renderList={(edit) =>
        events.length === 0 ? (
          <EmptyState message={t.noEvents} />
        ) : (
          [...days].map(([day, dayEvents]) => (
            <section key={day} aria-label={day}>
              <h3 className="mb-3 text-xl font-bold text-text-dark first-letter:uppercase">{day}</h3>
              <ul className="space-y-4">
                {dayEvents.map((event) => {
                  const title = localized(event.title, locale);
                  return (
                    <li key={event.id}>
                      <DetailCard
                        title={`${formatTime(event.starts_at, locale)} – ${formatTime(event.ends_at, locale)} · ${title}`}
                        badge={
                          <>
                            <StatusBadge>{dict.enums.programCategory[event.category]}</StatusBadge>
                            {!event.is_public && <StatusBadge tone="warning">{t.internal}</StatusBadge>}
                          </>
                        }
                        actions={
                          <ItemActions
                            name={title}
                            onEdit={() => edit(event)}
                            deleteAction={onDelete.bind(null, event.id)}
                            labels={actionLabels}
                            errors={dict.errors}
                          />
                        }
                      >
                        <div className="space-y-1 text-lg">
                          {event.zone_id && <p>{zoneNames.get(event.zone_id)}</p>}
                          {event.description && (
                            <p className="text-base">{localized(event.description, locale)}</p>
                          )}
                          <MissingTranslations value={event.title} template={dict.common.translationsMissing} />
                        </div>
                      </DetailCard>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )
      }
      renderForm={(editing, cancel, formKey) => (
        <ProgramEventForm
          key={formKey}
          action={onSave.bind(null, editing?.id ?? null)}
          event={editing}
          defaultStart={defaultStart}
          zones={zones}
          categories={categories}
          extraActions={cancel}
          t={t}
          common={dict.common}
          errors={dict.errors}
        />
      )}
    />
  );
}
