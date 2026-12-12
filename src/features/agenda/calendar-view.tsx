"use client";

import { Segmented } from "@/components/segmented";
import { CanvasSyncButton } from "@/features/canvas/canvas-sync";
import type { AgendaItem } from "@/lib/agenda";
import { useUrlState } from "@/lib/use-url-state";
import { AgendaList } from "./agenda-list";
import { MonthView } from "./month-view";

const VIEWS = { month: "Month", list: "List" };

export function CalendarView({ items, today }: { items: AgendaItem[]; today: string }) {
  const [params, update] = useUrlState();
  const view = params.get("view") === "list" ? "list" : "month";
  const toggle = (
    <>
      <CanvasSyncButton />
      <Segmented
        label="View"
        options={VIEWS}
        value={view}
        onChange={(next) => update({ view: next === "month" ? null : next })}
      />
    </>
  );

  return view === "list" ? (
    <AgendaList items={items} today={today} toggle={toggle} />
  ) : (
    <MonthView items={items} today={today} toggle={toggle} />
  );
}
