"use client";

import { useOptimistic, useTransition } from "react";
import { Check, ExternalLink, Flag } from "lucide-react";
import { useEditor } from "@/components/editor-provider";
import { setTaskDone } from "@/features/tasks/actions";
import type { AgendaItem } from "@/lib/agenda";
import { formatRelative, formatTime } from "@/lib/dates";
import { TASK_TYPES } from "@/lib/options";

/** The dot that says whether something is a task or a job application. */
export function KindDot({ kind }: { kind: AgendaItem["kind"] }) {
  return (
    <span
      aria-hidden
      className={`size-2.5 shrink-0 rounded-full ${kind === "task" ? "bg-task" : "bg-application"}`}
    />
  );
}

/** Opens whichever dialog edits this item. */
export function useOpenItem() {
  const { openTask, openApplication } = useEditor();
  return (item: AgendaItem) =>
    item.kind === "task" ? openTask({ task: item.task }) : openApplication(item.application);
}

export function AgendaRow({
  item,
  today,
  hideDate,
}: {
  item: AgendaItem;
  today: string;
  hideDate?: boolean;
}) {
  const openItem = useOpenItem();
  const [done, setDone] = useOptimistic(item.done);
  const [, startTransition] = useTransition();

  const checkable = item.kind === "task" && item.task.type !== "event";
  const url = item.kind === "task" ? item.task.url : item.application.url;
  const overdue = !done && item.date < today;
  const when = [
    !hideDate && formatRelative(item.date, today),
    item.time && formatTime(item.time),
  ].filter(Boolean);
  const details = [
    item.detail,
    item.kind === "task" && TASK_TYPES[item.task.type],
    item.kind === "task" && item.task.status === "in_progress" && !done && "In progress",
  ].filter(Boolean);

  return (
    <li className="group relative flex items-center gap-3.5 px-5 py-3 hover:bg-hover/60">
      {checkable ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`Mark “${item.title}” done`}
          onClick={() =>
            startTransition(async () => {
              setDone(!done);
              await setTaskDone(item.task.id, !done);
            })
          }
          // The pseudo-element widens the tap target without changing the size.
          className="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-lg border-2 border-muted/60 text-transparent before:absolute before:-inset-2.5 hover:border-brand aria-checked:border-brand aria-checked:bg-brand aria-checked:text-white"
        >
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </button>
      ) : (
        <span className="flex size-6 shrink-0 items-center justify-center">
          <KindDot kind={item.kind} />
        </span>
      )}

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => openItem(item)}
          // Stretches over the row so anywhere on it opens the editor.
          className="block max-w-full truncate text-left text-lg leading-snug font-medium after:absolute after:inset-0"
        >
          <span className={done ? "text-muted line-through" : ""}>{item.title}</span>
        </button>
        {details.length > 0 && (
          <p className="truncate text-muted">{details.join(" · ")}</p>
        )}
      </div>

      {item.highPriority && !done && (
        <Flag className="size-5 shrink-0 fill-current text-danger" role="img" aria-label="High priority" />
      )}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open link for “${item.title}”`}
          className="btn-icon relative z-10 -my-1"
        >
          <ExternalLink className="size-5" aria-hidden />
        </a>
      )}
      {when.length > 0 && (
        <span
          className={`shrink-0 text-right tabular-nums ${overdue ? "font-medium text-danger" : "text-muted"}`}
        >
          {when.join(", ")}
        </span>
      )}
    </li>
  );
}
