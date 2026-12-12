import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { Briefcase, CalendarCheck, PartyPopper } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageLoading } from "@/components/page-loading";
import { getAgenda } from "@/db/queries";
import { AgendaGroups } from "@/features/agenda/agenda-groups";
import { AgendaRow } from "@/features/agenda/agenda-row";
import { STRIP_DAYS, TwoWeekStrip } from "@/features/agenda/two-week-strip";
import { Pipeline } from "@/features/applications/pipeline";
import { groupOpenItems } from "@/lib/agenda";
import { addDays, formatDate } from "@/lib/dates";
import { isActive } from "@/lib/options";

/** Keeps "Coming up" about as tall as the panels beside it. */
const MAX_COMING_UP = 6;

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { today, items, applications } = await getAgenda();

  const open = items.filter((item) => !item.done);
  const overdue = open.filter((item) => item.date < today);
  const dueToday = open.filter((item) => item.date === today);
  const dueThisWeek = open.filter(
    (item) => item.date >= today && item.date <= addDays(today, 6),
  );
  const comingUp = open.filter(
    (item) => item.date > today && item.date < addDays(today, STRIP_DAYS),
  );
  const hidden = Math.max(0, comingUp.length - MAX_COMING_UP);
  const active = applications.filter((application) => isActive(application.status));

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-[1.7fr_repeat(4,1fr)]">
        <h1 className="col-span-2 flex flex-col justify-center rounded-2xl bg-brand px-6 py-5 text-white lg:col-span-1">
          <span className="text-lg font-medium text-white/85">
            {formatDate(today, { weekday: "long" })}
          </span>{" "}
          <span className="text-4xl font-semibold tracking-tight whitespace-nowrap">
            {formatDate(today, { month: "long", day: "numeric" })}
          </span>
        </h1>
        <StatTile
          label="Overdue"
          value={overdue.length}
          href="/calendar?view=list"
          tint={overdue.length > 0 ? "bg-danger-soft" : "bg-surface"}
        />
        <StatTile
          label="Due today"
          value={dueToday.length}
          href={`/calendar?day=${today}`}
          tint="bg-task-soft"
        />
        <StatTile
          label="Next 7 days"
          value={dueThisWeek.length}
          href="/calendar?view=list"
          tint="bg-task-soft"
        />
        <StatTile
          label="Active applications"
          value={active.length}
          href="/applications"
          tint="bg-application-soft"
        />
      </div>

      <TwoWeekStrip items={items} today={today} />

      <div className="grid flex-1 grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Today">
          {overdue.length + dueToday.length > 0 ? (
            <ul className="pb-2">
              {[...overdue, ...dueToday].map((item) => (
                <AgendaRow key={item.key} item={item} today={today} hideDate={item.date === today} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={PartyPopper} title="Nothing due today">
              Anything due today or overdue shows up here.
            </EmptyState>
          )}
        </Panel>

        <Panel title="Coming up" href="/calendar?view=list">
          {comingUp.length > 0 ? (
            <>
              <AgendaGroups
                groups={groupOpenItems(comingUp.slice(0, MAX_COMING_UP), today)}
                today={today}
                hideCounts={hidden > 0}
              />
              {hidden > 0 && (
                <Link
                  href="/calendar?view=list"
                  className="mt-auto px-5 py-3 text-muted hover:text-ink"
                >
                  {hidden} more in the next two weeks
                </Link>
              )}
            </>
          ) : (
            <EmptyState icon={CalendarCheck} title="The next two weeks are clear">
              Add a task with a due date and it will show up here.
            </EmptyState>
          )}
        </Panel>

        <Panel title="Applications" href="/applications" className="lg:max-xl:col-span-2">
          {applications.length > 0 ? (
            <Pipeline applications={applications} today={today} />
          ) : (
            <EmptyState icon={Briefcase} title="No applications yet">
              Add a role you&apos;re interested in to start tracking it.
            </EmptyState>
          )}
        </Panel>
      </div>
    </>
  );
}

function StatTile({
  label,
  value,
  href,
  tint,
}: {
  label: string;
  value: number;
  href: string;
  tint: string;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col justify-between gap-2 rounded-2xl border border-transparent px-5 py-4 transition-colors hover:border-muted/50 ${tint}`}
    >
      <span className="font-medium">{label}</span>
      <span className="text-5xl font-semibold tracking-tight">{value}</span>
    </Link>
  );
}

function Panel({
  title,
  href,
  className = "",
  children,
}: {
  title: string;
  href?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`card flex flex-col ${className}`} aria-label={title}>
      <div className="flex items-baseline justify-between px-5 pt-4 pb-2">
        <h2 className="text-xl font-semibold">{title}</h2>
        {href && (
          <Link href={href} className="text-muted hover:text-ink">
            See all
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
