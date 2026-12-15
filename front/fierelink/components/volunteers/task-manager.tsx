"use client";

import { useState } from "react";

import { CrudForm } from "@/components/dashboard/crud-form";
import { type BadgeTone, DetailCard, EmptyState, StatusBadge } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/forms/action-button";
import type { ErrorMessages } from "@/components/forms/use-form-action";
import { Button } from "@/components/ui/button";
import { Fieldset, type Option, SelectField, TextArea, TextField } from "@/components/ui/fields";
import type { ActionState } from "@/lib/api/errors";
import type { Schemas } from "@/lib/api/types";
import type { Dictionary } from "@/lib/i18n/dictionaries";

const taskTone: Record<Schemas["TaskStatus"], BadgeTone> = {
  todo: "neutral",
  doing: "primary",
  done: "success",
};

export type TaskRow = Schemas["TaskRead"] & {
  assigneeName: string;
  dueLabel: string;
  overdue: boolean;
};

/** Preparation tasks of a fair: who does what, before when, and how far it got. */
export function TaskManager({
  tasks,
  members,
  statuses,
  onCreate,
  onUpdate,
  onDelete,
  t,
  common,
  errors,
}: {
  tasks: TaskRow[];
  members: Option[];
  statuses: Option[];
  onCreate: (state: ActionState, form: FormData) => Promise<ActionState>;
  onUpdate: (taskId: string, state: ActionState, form: FormData) => Promise<ActionState>;
  onDelete: (taskId: string) => Promise<ActionState>;
  t: Dictionary["volunteers"];
  common: Dictionary["common"];
  errors: ErrorMessages;
}) {
  const [editing, setEditing] = useState<TaskRow | null>(null);
  const statusLabel = new Map(statuses.map((option) => [option.value, option.label]));
  const labels = {
    title: t.taskTitle,
    description: t.taskDescription,
    assignee_id: t.taskAssignee,
    due_date: t.taskDueDate,
    status: t.taskStatus,
  };

  return (
    <div className="space-y-8">
      {tasks.length === 0 ? (
        <EmptyState message={t.noTasks} />
      ) : (
        <ul className="space-y-4">
          {tasks.map((task) => (
            <li key={task.id}>
              <DetailCard
                title={task.title}
                badge={
                  <span className="flex flex-wrap gap-2">
                    <StatusBadge tone={taskTone[task.status]}>{statusLabel.get(task.status)}</StatusBadge>
                    {task.overdue && <StatusBadge tone="danger">{t.overdue}</StatusBadge>}
                  </span>
                }
                actions={
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      aria-label={`${t.edit} : ${task.title}`}
                      onClick={() => setEditing(task)}
                    >
                      {t.edit}
                    </Button>
                    <ActionButton
                      action={onDelete.bind(null, task.id)}
                      label={`${t.delete} : ${task.title}`}
                      pendingLabel={common.sending}
                      doneMessage={t.taskDeleted}
                      errors={errors}
                      errorTitle={common.errorSummary}
                      variant="secondary"
                    />
                  </>
                }
              >
                <dl className="grid gap-x-6 gap-y-2 text-lg sm:grid-cols-[auto_1fr]">
                  <dt className="font-semibold">{t.taskAssignee}</dt>
                  <dd>{task.assigneeName || t.unassigned}</dd>
                  {task.dueLabel && (
                    <>
                      <dt className="font-semibold">{t.taskDueDate}</dt>
                      <dd>{task.dueLabel}</dd>
                    </>
                  )}
                </dl>
                {task.description && <p className="mt-3 whitespace-pre-line text-lg">{task.description}</p>}
              </DetailCard>
            </li>
          ))}
        </ul>
      )}

      <CrudForm
        key={editing?.id ?? "new-task"}
        action={editing ? onUpdate.bind(null, editing.id) : onCreate}
        labels={labels}
        errors={errors}
        errorTitle={common.errorSummary}
        submitLabel={editing ? common.save : t.addTask}
        pendingLabel={common.sending}
        doneMessage={t.taskSaved}
        extraActions={
          editing && (
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
              {t.cancel}
            </Button>
          )
        }
      >
        {(field) => (
          <Fieldset legend={editing ? t.editTask : t.addTask}>
            <TextField
              name="title"
              id="task-title"
              label={t.taskTitle}
              defaultValue={editing?.title ?? ""}
              error={field("title")}
            />
            <TextArea
              name="description"
              id="task-description"
              label={t.taskDescription}
              optionalLabel={common.optional}
              defaultValue={editing?.description ?? ""}
              error={field("description")}
            />
            <div className="grid gap-6 sm:grid-cols-3">
              <SelectField
                name="assignee_id"
                id="task-assignee"
                label={t.taskAssignee}
                optionalLabel={common.optional}
                options={[{ value: "", label: t.unassigned }, ...members]}
                defaultValue={editing?.assignee_id ?? ""}
                error={field("assignee_id")}
              />
              <TextField
                name="due_date"
                id="task-due-date"
                type="date"
                label={t.taskDueDate}
                optionalLabel={common.optional}
                defaultValue={editing?.due_date ?? ""}
                error={field("due_date")}
              />
              <SelectField
                name="status"
                id="task-status"
                label={t.taskStatus}
                options={statuses}
                defaultValue={editing?.status ?? "todo"}
                error={field("status")}
              />
            </div>
          </Fieldset>
        )}
      </CrudForm>
    </div>
  );
}
