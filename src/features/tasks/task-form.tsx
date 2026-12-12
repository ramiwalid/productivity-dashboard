"use client";

import { NotesField, RecordForm, SelectField, TextField } from "@/components/record-form";
import type { Task } from "@/db/schema";
import { todayLocal } from "@/lib/dates";
import { PRIORITIES, TASK_STATUSES, TASK_TYPES } from "@/lib/options";
import { deleteTask, saveTask } from "./actions";

export const CONTEXT_LIST_ID = "task-contexts";

export function TaskForm({
  task,
  date,
  onClose,
}: {
  task?: Task;
  date?: string;
  onClose: () => void;
}) {
  return (
    <RecordForm
      saveLabel={task ? "Save changes" : "Add task"}
      onSave={(values) => saveTask(task?.id ?? null, values)}
      onDelete={task && (() => deleteTask(task.id))}
      onClose={onClose}
    >
      <TextField label="Title" name="title" defaultValue={task?.title} data-autofocus />
      <SelectField
        label="Type"
        name="type"
        options={TASK_TYPES}
        defaultValue={task?.type ?? "assignment"}
        className="sm:col-span-2"
      />
      <TextField
        label="Course or project"
        name="context"
        list={CONTEXT_LIST_ID}
        autoComplete="off"
        defaultValue={task?.context}
        className="sm:col-span-4"
      />
      <TextField
        label="Date"
        name="dueDate"
        type="date"
        defaultValue={task?.dueDate ?? date ?? todayLocal()}
        className="sm:col-span-3"
      />
      <TextField
        label="Time (optional)"
        name="dueTime"
        type="time"
        defaultValue={task?.dueTime}
        className="sm:col-span-3"
      />
      <SelectField
        label="Priority"
        name="priority"
        options={PRIORITIES}
        defaultValue={task?.priority ?? "medium"}
        className="sm:col-span-3"
      />
      <SelectField
        label="Status"
        name="status"
        options={TASK_STATUSES}
        defaultValue={task?.status ?? "todo"}
        className="sm:col-span-3"
      />
      <TextField
        label="Link"
        name="url"
        inputMode="url"
        placeholder="canvas.school.edu/…"
        defaultValue={task?.url}
      />
      <NotesField defaultValue={task?.notes} />
    </RecordForm>
  );
}
