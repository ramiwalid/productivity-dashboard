import Link from "next/link";
import type { AgendaItem } from "@/lib/agenda";
import { addDays, formatDate } from "@/lib/dates";
import { KindDot } from "./agenda-row";

export const STRIP_DAYS = 14;
const MAX_DOTS = 5;

/** Two weeks at a glance: one dot per thing due, stacked by day. */
export function TwoWeekStrip({ items, today }: { items: AgendaItem[]; today: string }) {
  const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(today, i));

  return (
    <section className="card p-5" aria-labelledby="strip-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="strip-title" className="text-xl font-semibold">
          Next two weeks
        </h2>
        <div className="flex gap-5 text-muted">
          <span className="flex items-center gap-1.5">
            <KindDot kind="task" /> Tasks
          </span>
          <span className="flex items-center gap-1.5">
            <KindDot kind="application" /> Applications
          </span>
        </div>
      </div>
      <ol className="grid grid-cols-14 gap-0.5 sm:gap-2">
        {days.map((day, index) => {
          const due = items.filter((item) => !item.done && item.date === day);
          const hidden = due.length > MAX_DOTS ? due.length - MAX_DOTS + 1 : 0;
          return (
            <li key={day} className="group relative">
              <Link
                href={`/calendar?day=${day}`}
                aria-label={`${formatDate(day, { weekday: "long", month: "long", day: "numeric" })}, ${due.length} due`}
                className={`flex h-40 flex-col items-center rounded-xl pt-2 pb-2 transition-colors hover:bg-hover ${index === 0 ? "bg-task-soft" : "bg-page"}`}
              >
                <span className="flex flex-1 flex-col items-center justify-end gap-1 pb-2.5">
                  {hidden > 0 && (
                    <span className="text-sm leading-none text-muted tabular-nums">+{hidden}</span>
                  )}
                  {due.slice(0, due.length - hidden).map((item) => (
                    <span
                      key={item.key}
                      className={`size-3 rounded-full sm:size-3.5 ${item.kind === "task" ? "bg-task" : "bg-application"}`}
                    />
                  ))}
                </span>
                <span className="text-sm text-muted">
                  {formatDate(day, { weekday: "narrow" })}
                  <span className="max-sm:hidden">
                    {formatDate(day, { weekday: "short" }).slice(1)}
                  </span>
                </span>
                <span
                  className={`text-base font-semibold tabular-nums sm:text-xl`}
                >
                  {Number(day.slice(8))}
                </span>
              </Link>
              {due.length > 0 && (
                <div
                  aria-hidden
                  className={`pointer-events-none absolute top-full z-10 mt-1 hidden w-64 rounded-xl border bg-surface p-4 shadow-lg group-focus-within:block group-hover:block ${index < STRIP_DAYS / 2 ? "left-0" : "right-0"}`}
                >
                  <p className="mb-1 font-medium">
                    {formatDate(day, { weekday: "short", month: "short", day: "numeric" })}
                  </p>
                  <ul className="space-y-1">
                    {due.map((item) => (
                      <li key={item.key} className="flex items-center gap-2 text-muted">
                        <KindDot kind={item.kind} />
                        <span className="truncate">{item.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
