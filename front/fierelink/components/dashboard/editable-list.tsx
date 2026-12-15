"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/api/errors";

/**
 * A list whose items are edited in the form below it. "Edit" fills the form and takes the
 * focus there, so keyboard and screen-reader users land on what they asked for.
 */
export function EditableList<T extends { id: string }>({
  renderList,
  renderForm,
  cancelLabel,
}: {
  renderList: (edit: (item: T) => void) => ReactNode;
  /** `cancel` is the button that leaves edit mode, shown only while editing. */
  renderForm: (editing: T | null, cancel: ReactNode, formKey: string) => ReactNode;
  cancelLabel: string;
}) {
  const [editing, setEditing] = useState<T | null>(null);
  const formArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing) formArea.current?.focus();
  }, [editing]);

  const cancel = editing && (
    <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
      {cancelLabel}
    </Button>
  );
  return (
    <div className="space-y-8">
      {renderList(setEditing)}
      <div ref={formArea} tabIndex={-1}>
        {renderForm(editing, cancel, editing?.id ?? "new")}
      </div>
    </div>
  );
}

/** "Edit" and "Delete" buttons of one item, named after it for screen readers. */
export function ItemActions({
  name,
  onEdit,
  deleteAction,
  labels,
  errors,
}: {
  name: string;
  onEdit: () => void;
  deleteAction?: (state: ActionState, form: FormData) => Promise<ActionState>;
  labels: { edit: string; delete: string; deleted: string; sending: string; errorSummary: string };
  errors: ErrorMessages;
}) {
  return (
    <>
      <Button type="button" variant="secondary" onClick={onEdit}>
        {`${labels.edit} · ${name}`}
      </Button>
      {deleteAction && (
        <ActionButton
          action={deleteAction}
          label={`${labels.delete} · ${name}`}
          pendingLabel={labels.sending}
          doneMessage={labels.deleted}
          errors={errors}
          errorTitle={labels.errorSummary}
          variant="secondary"
          removesItself
        />
      )}
    </>
  );
}
