"use client";

import { type ReactNode, useRef, useState } from "react";

import { CrudForm, type FieldErrorLookup } from "@/components/dashboard/crud-form";
import { DetailCard, EmptyState } from "@/components/dashboard/shell";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import { Fieldset } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import type { ActionState } from "@/lib/api/errors";
import { fill } from "@/lib/i18n/format";

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

export type RecordTexts = {
  empty: string;
  add: string;
  /** Visible label of each edit button. */
  editButton: string;
  /** "Edit {name}": title of the form, and accessible name of the edit button. */
  editTitle: string;
  delete: string;
  /** "Delete {name}? ..." asked before deleting. */
  deleteQuestion: string;
  confirmDelete: string;
  saved: string;
  deleted: string;
  cancel: string;
  save: string;
  sending: string;
  errorTitle: string;
};

/**
 * A list of records shown as cards, each with edit and delete buttons, and one form below to
 * add a record or edit the selected one. Editing moves the focus to the form, and back to the
 * list when it is cancelled, so keyboard and screen-reader users never lose their place.
 */
export function RecordManager<T extends { id: string }>({
  items,
  title,
  details,
  badge,
  extraActions,
  onCreate,
  onUpdate,
  onDelete,
  labels,
  targets,
  renderFields,
  texts,
  errors,
  formId,
}: {
  items: T[];
  title: (item: T) => string;
  details?: (item: T) => ReactNode;
  badge?: (item: T) => ReactNode;
  extraActions?: (item: T) => ReactNode;
  onCreate?: Action;
  onUpdate?: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete?: (id: string, state: ActionState, form: FormData) => Promise<ActionState>;
  labels: Record<string, string>;
  targets?: Record<string, string>;
  renderFields: (editing: T | undefined, field: FieldErrorLookup) => ReactNode;
  texts: RecordTexts;
  errors: ErrorMessages;
  /** Distinct id when the page holds several managers. */
  formId: string;
}) {
  const [editing, setEditing] = useState<T>();
  const [saved, setSaved] = useState(0);
  const formTitle = useRef<HTMLHeadingElement>(null);

  function startEdit(item: T) {
    setSaved(0);
    setEditing(item);
    requestAnimationFrame(() => formTitle.current?.focus());
  }

  function stopEdit() {
    const id = editing?.id;
    setEditing(undefined);
    if (id) requestAnimationFrame(() => document.getElementById(`${formId}-${id}`)?.focus());
  }

  const target = editing && onUpdate ? onUpdate.bind(null, editing.id) : onCreate;
  // Once saved, the form is emptied (a fresh copy is mounted) and the outcome announced above it,
  // so a second click never adds the same record twice.
  const action: Action | undefined =
    target &&
    (async (state, form) => {
      const result = await target(state, form);
      if (result.status === "success") {
        setEditing(undefined);
        setSaved((count) => count + 1);
      }
      return result;
    });

  return (
    <div className="space-y-8">
      {items.length === 0 ? (
        <EmptyState message={texts.empty} />
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.id}>
              <DetailCard
                title={title(item)}
                badge={badge?.(item)}
                actions={
                  <>
                    {extraActions?.(item)}
                    {onUpdate && (
                      <Button
                        id={`${formId}-${item.id}`}
                        type="button"
                        variant="secondary"
                        onClick={() => startEdit(item)}
                        aria-label={fill(texts.editTitle, { name: title(item) })}
                      >
                        {texts.editButton}
                      </Button>
                    )}
                    {onDelete && (
                      <ConfirmActionButton
                        action={onDelete.bind(null, item.id)}
                        label={texts.delete}
                        accessibleLabel={`${texts.delete} : ${title(item)}`}
                        question={fill(texts.deleteQuestion, { name: title(item) })}
                        confirmLabel={texts.confirmDelete}
                        cancelLabel={texts.cancel}
                        pendingLabel={texts.sending}
                        doneMessage={texts.deleted}
                        errors={errors}
                        errorTitle={texts.errorTitle}
                      />
                    )}
                  </>
                }
              >
                {details?.(item)}
              </DetailCard>
            </li>
          ))}
        </ul>
      )}

      {action && (
        <div>
          {saved > 0 && (
            <div className="mb-4">
              <Notice tone="success">{texts.saved}</Notice>
            </div>
          )}
          <h3
            ref={formTitle}
            tabIndex={-1}
            className="mb-4 text-xl font-bold text-text-dark"
            id={`${formId}-form-title`}
          >
            {editing ? fill(texts.editTitle, { name: title(editing) }) : texts.add}
          </h3>
          <CrudForm
            key={editing?.id ?? `${formId}-new-${saved}`}
            action={action}
            labels={labels}
            targets={targets}
            errors={errors}
            errorTitle={texts.errorTitle}
            submitLabel={editing ? texts.save : texts.add}
            pendingLabel={texts.sending}
            extraActions={
              editing && (
                <Button type="button" variant="secondary" onClick={stopEdit}>
                  {texts.cancel}
                </Button>
              )
            }
          >
            {(field) => (
              <Fieldset legend={editing ? fill(texts.editTitle, { name: title(editing) }) : texts.add}>
                {renderFields(editing, field)}
              </Fieldset>
            )}
          </CrudForm>
        </div>
      )}
    </div>
  );
}
