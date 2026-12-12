"use client";

import type { ReactNode } from "react";
import { CalendarCheck } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { FilterSelect } from "@/components/filter-select";
import { type AgendaItem, groupOpenItems } from "@/lib/agenda";
import { TASK_TYPES } from "@/lib/options";
import { useUrlState } from "@/lib/use-url-state";
import { AgendaGroups } from "./agenda-groups";
import { AgendaRow } from "./agenda-row";

const TYPES = { ...TASK_TYPES, application: "Applications" };

/** Every item in date order, with finished ones tucked away at the end. */
export function AgendaList({
  items,
  today,
  toggle,
}: {
  items: AgendaItem[];
  today: string;
  toggle: ReactNode;
}) {
  const [params, update] = useUrlState();
  const type = params.get("type") ?? "";
  const context = params.get("context") ?? "";

  const contexts = [
    ...new Set(items.flatMap((item) => (item.kind === "task" && item.task.context) || [])),
  ].sort();

  const filtered = items.filter((item) => {
    const itemType = item.kind === "task" ? item.task.type : "application";
    const itemContext = item.kind === "task" ? item.task.context : null;
    return (!type || itemType === type) && (!context || itemContext === context);
  });
  const groups = groupOpenItems(filtered, today);
  const done = filtered.filter((item) => item.done).reverse();

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight">Everything due</h1>
        <FilterSelect
          label="Filter by type"
          all="All types"
          options={TYPES}
          value={type}
          onChange={(value) => update({ type: value })}
        />
        {(contexts.length > 0 || context) && (
          <FilterSelect
            label="Filter by course or project"
            all="All courses and projects"
            options={Object.fromEntries(contexts.map((name) => [name, name]))}
            value={context}
            onChange={(value) => update({ context: value })}
          />
        )}
        {toggle}
      </div>

      <div className="card flex flex-1 flex-col">
        {groups.length > 0 ? (
          <AgendaGroups groups={groups} today={today} />
        ) : (
          <EmptyState
            icon={CalendarCheck}
            title={type || context ? "Nothing open matches these filters" : "You're all caught up"}
          />
        )}
        {done.length > 0 && (
          <details className="py-2.5">
            <summary className="px-5 py-1.5 font-semibold">
              Done and past <span className="ml-1 font-normal text-muted">{done.length}</span>
            </summary>
            <ul>
              {done.map((item) => (
                <AgendaRow key={item.key} item={item} today={today} />
              ))}
            </ul>
          </details>
        )}
      </div>
    </>
  );
}
