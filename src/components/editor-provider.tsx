"use client";

import { type ReactNode, createContext, use, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { Application, Task } from "@/db/schema";
import { ApplicationForm } from "@/features/applications/application-form";
import { CompanyLogo } from "@/features/applications/company-logo";
import type { ApplicationDraft } from "@/features/job-import/actions";
import { AddApplication } from "@/features/job-import/add-application";
import { TaskForm } from "@/features/tasks/task-form";
import { Modal } from "./modal";

type Editor = {
  /** Pass a task to edit it, or a date to start a new one on that day. */
  openTask: (options?: { task?: Task; date?: string }) => void;
  /** Pass an application to edit it, or nothing to add one. */
  openApplication: (application?: Application) => void;
};

const EditorContext = createContext<Editor | null>(null);

export function useEditor(): Editor {
  const editor = use(EditorContext);
  if (!editor) throw new Error("useEditor must be used inside EditorProvider");
  return editor;
}

type Open =
  | { kind: "task"; task?: Task; date?: string }
  | { kind: "import" }
  | { kind: "application"; view: "new" | "edit" | "added" | "duplicate"; application?: Application }
  | { kind: "review"; draft: ApplicationDraft };

const APPLICATION_TITLES = {
  new: "New application",
  edit: "Edit application",
  added: "Application added",
  duplicate: "Already on your list",
};

function reviewNote(draft: ApplicationDraft): string {
  return draft.role
    ? "This site only shares part of the posting. Check these details, then add it."
    : "This posting couldn't be read. It may need a sign-in, or the site may turn apps away. Fill in the rest and the link is kept.";
}

/** Owns the add/edit dialogs so any page can open them. */
export function EditorProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  const editor = useMemo<Editor>(
    () => ({
      openTask: (options) => setOpen({ kind: "task", ...options }),
      openApplication: (application) =>
        setOpen(application ? { kind: "application", view: "edit", application } : { kind: "import" }),
    }),
    [],
  );

  return (
    <EditorContext value={editor}>
      {children}
      {open?.kind === "task" && (
        <Modal
          title={open.task ? "Edit task" : "New task"}
          note={
            open.task?.fromCanvas
              ? "This is synced with Canvas. If the due date changes there, it changes here too. Deleting it only removes it from this app."
              : undefined
          }
          onClose={close}
        >
          <TaskForm task={open.task} date={open.date} onClose={close} />
        </Modal>
      )}
      {open?.kind === "import" && (
        <Modal key="import" title="Add application" onClose={close}>
          <AddApplication
            onAdded={(application) => setOpen({ kind: "application", view: "added", application })}
            onDuplicate={(application) =>
              setOpen({ kind: "application", view: "duplicate", application })
            }
            onReview={(draft) => setOpen({ kind: "review", draft })}
            onManual={() => setOpen({ kind: "application", view: "new" })}
          />
        </Modal>
      )}
      {open?.kind === "application" && (
        <Modal
          key="application"
          title={APPLICATION_TITLES[open.view]}
          icon={open.application && <CompanyLogo {...open.application} />}
          onClose={close}
        >
          <ApplicationForm
            application={open.application}
            justAdded={open.view === "added"}
            onClose={close}
          />
        </Modal>
      )}
      {open?.kind === "review" && (
        <Modal
          key="review"
          title="Finish adding this"
          note={reviewNote(open.draft)}
          icon={open.draft.company && <CompanyLogo {...open.draft} />}
          onClose={close}
        >
          <ApplicationForm draft={open.draft} onClose={close} />
        </Modal>
      )}
    </EditorContext>
  );
}

export function AddTaskButton({ date }: { date?: string }) {
  const { openTask } = useEditor();
  return (
    <button className="btn" onClick={() => openTask({ date })}>
      <Plus className="size-5" aria-hidden />
      Add task
    </button>
  );
}
