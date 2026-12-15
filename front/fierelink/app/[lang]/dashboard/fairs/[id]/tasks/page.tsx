import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardSection } from "@/components/dashboard/shell";
import { TaskManager, type TaskRow } from "@/components/volunteers/task-manager";
import { api } from "@/lib/api/client";
import { allPages } from "@/lib/api/pages";
import { taskStatuses } from "@/lib/enums";
import { fairDay, requestTime } from "@/lib/fair-time";
import { getDictionary, getLocale } from "@/lib/i18n/dictionaries";
import { formatDate } from "@/lib/i18n/format";
import { getFair, getMembers } from "@/lib/planning-data";
import { expectData, requireUser } from "@/lib/session";

import { createTask, deleteTask, updateTask } from "./actions";

type Props = PageProps<"/[lang]/dashboard/fairs/[id]/tasks">;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).volunteers.tasksTitle };
}

const statusOrder: Record<string, number> = { doing: 0, todo: 1, done: 2 };

async function Tasks({ params }: Props) {
  const [{ id }, locale, dict] = await Promise.all([params, getLocale(), getDictionary()]);
  const t = dict.volunteers;
  const { headers } = await requireUser(locale);
  const fair = await getFair(id, headers, locale);
  const [tasks, members] = await Promise.all([
    allPages(async (limit, offset) =>
      expectData(
        await api.GET("/api/v1/fairs/{parent_id}/tasks", {
          headers,
          params: { path: { parent_id: id }, query: { limit, offset } },
        }),
        locale,
      ),
    ),
    getMembers(fair.organization_id, headers, locale),
  ]);
  const today = fairDay(requestTime().toISOString());
  const names = new Map(members.map((member) => [member.user_id, member.full_name]));

  // Work in progress first, then what is left to do by due date, finished tasks last.
  const rows: TaskRow[] = tasks
    .map((task) => ({
      ...task,
      assigneeName: task.assignee_id ? (names.get(task.assignee_id) ?? "") : "",
      dueLabel: task.due_date ? formatDate(task.due_date, locale) : "",
      overdue: task.status !== "done" && task.due_date !== null && task.due_date < today,
    }))
    .sort(
      (a, b) =>
        statusOrder[a.status] - statusOrder[b.status] ||
        (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
        a.title.localeCompare(b.title),
    );

  return (
    <DashboardSection id="tasks" title={t.tasksTitle} intro={t.tasksIntro}>
      <TaskManager
        tasks={rows}
        members={members.map((member) => ({ value: member.user_id, label: member.full_name }))}
        statuses={taskStatuses.map((value) => ({ value, label: dict.enums.taskStatus[value] }))}
        onCreate={createTask.bind(null, id)}
        onUpdate={updateTask}
        onDelete={deleteTask}
        t={t}
        common={dict.common}
        errors={dict.errors}
      />
    </DashboardSection>
  );
}

export default async function FairTasksPage(props: Props) {
  const dict = await getDictionary();
  return (
    <Suspense fallback={<p className="text-lg">{dict.common.loading}</p>}>
      <Tasks {...props} />
    </Suspense>
  );
}
