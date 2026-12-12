"use client";

import type { ReactNode } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { AddTaskButton } from "@/components/editor-provider";
import { EmptyState } from "@/components/empty-state";
import type { AgendaItem } from "@/lib/agenda";
import { formatDate, formatTime, isDate, monthWeeks, shiftMonth } from "@/lib/dates";
import { useUrlState } from "@/lib/use-url-state";
import { AgendaRow, KindDot, useOpenItem } from "./agenda-row";

const MAX_CHIPS = 3;

/** A month grid beside the details of the selected day. */
export function MonthView({
  items,
  today,
  toggle,
}: {
  items: AgendaItem[];
  today: string;
  toggle: ReactNode;
}) {
  const [params, update] = useUrlState();
  const dayParam = params.get("day");
  const selected = isDate(dayParam) ? dayParam : today;
  const weeks = monthWeeks(selected);
  const byDay = Map.groupBy(items, (item) => item.date);
  const selectedItems = byDay.get(selected) ?? [];

  function showMonth(offset: number) {
    const first = shiftMonth(selected, offset);
    // Land on today when returning to the current month.
    update({ day: first.slice(0, 7) === today.slice(0, 7) ? null : first });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight" aria-live="polite">
          {formatDate(selected, { month: "long", year: "numeric" })}
        </h1>
        <button className="btn-icon" aria-label="Previous month" onClick={() => showMonth(-1)}>
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <button className="btn" onClick={() => update({ day: null })}>
          Today
        </button>
        <button className="btn-icon" aria-label="Next month" onClick={() => showMonth(1)}>
          <ChevronRight className="size-6" aria-hidden />
        </button>
        {toggle}
      </div>

      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="card flex flex-col overflow-hidden">
          <div className="grid grid-cols-7 border-b text-center font-medium text-muted">
            {weeks[0].map((day) => (
              <div key={day} className="py-2">
                {formatDate(day, { weekday: "short" })}
              </div>
            ))}
          </div>
          <div className="grid flex-1 auto-rows-fr grid-cols-7 gap-px bg-line">
            {weeks.flat().map((day) => (
              <DayCell
                key={day}
                day={day}
                items={byDay.get(day) ?? []}
                isToday={day === today}
                isSelected={day === selected}
                inMonth={day.slice(0, 7) === selected.slice(0, 7)}
                onSelect={() => update({ day: day === today ? null : day })}
              />
            ))}
          </div>
        </div>

        <section className="card flex flex-col" aria-labelledby="selected-day">
          <div className="flex items-center justify-between gap-2 border-b py-3 pr-3 pl-5">
            <h2 id="selected-day" className="text-xl font-semibold">
              {formatDate(selected, { weekday: "short", month: "short", day: "numeric" })}
            </h2>
            <AddTaskButton date={selected} />
          </div>
          {selectedItems.length > 0 ? (
            <ul className="py-1">
              {selectedItems.map((item) => (
                <AgendaRow key={item.key} item={item} today={today} hideDate />
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarCheck} title="Nothing on this day" />
          )}
        </section>
      </div>
    </>
  );
}

function DayCell({
  day,
  items,
  isToday,
  isSelected,
  inMonth,
  onSelect,
}: {
  day: string;
  items: AgendaItem[];
  isToday: boolean;
  isSelected: boolean;
  inMonth: boolean;
  onSelect: () => void;
}) {
  const openItem = useOpenItem();
  // Give the last slot to "+N more" only when something has to be hidden.
  const visible = items.length > MAX_CHIPS ? items.slice(0, MAX_CHIPS - 1) : items;

  return (
    <div
      className={`relative min-h-16 p-1 sm:min-h-30 sm:p-1.5 ${inMonth ? "bg-surface" : "bg-page"}`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        aria-label={`${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}, ${items.length} scheduled`}
        className="absolute inset-0 hover:bg-hover/50 focus-visible:-outline-offset-2 aria-pressed:shadow-[inset_0_0_0_2px_var(--brand)]"
      />
      <div className="pointer-events-none relative">
        <span
          className={`flex size-7 items-center justify-center rounded-full tabular-nums max-sm:mx-auto ${
            isToday ? "bg-brand font-semibold text-white" : inMonth ? "" : "text-muted"
          }`}
        >
          {Number(day.slice(8))}
        </span>

        {/* Phones only have room for dots; the day's details are below the grid. */}
        <div className="mt-1 flex justify-center gap-0.5 sm:hidden">
          {items.slice(0, MAX_CHIPS).map((item) => (
            <KindDot key={item.key} kind={item.kind} />
          ))}
        </div>

        <ul className="mt-1 hidden space-y-1 sm:block">
          {visible.map((item) => (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => openItem(item)}
                title={[item.title, item.detail, item.time && formatTime(item.time)]
                  .filter(Boolean)
                  .join(" · ")}
                className={`pointer-events-auto flex w-full items-center gap-1.5 rounded-md border border-transparent px-1.5 py-px text-left text-sm hover:border-muted/60 ${
                  item.done ? "" : item.kind === "task" ? "bg-task-soft" : "bg-application-soft"
                }`}
              >
                <KindDot kind={item.kind} />
                <span className={`truncate ${item.done ? "text-muted line-through" : ""}`}>
                  {item.title}
                </span>
              </button>
            </li>
          ))}
          {items.length > visible.length && (
            <li className="px-1.5 text-sm text-muted">+{items.length - visible.length} more</li>
          )}
        </ul>
      </div>
    </div>
  );
}
