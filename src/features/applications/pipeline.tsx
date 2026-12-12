import Link from "next/link";
import type { Application } from "@/db/schema";
import { formatRelative } from "@/lib/dates";
import { ACTIVE_STATUSES, APPLICATION_STATUSES } from "@/lib/options";
import { CompanyLogo } from "./company-logo";

const MAX_WAITING = 4;

/** How many applications sit at each stage, and which have waited longest. */
export function Pipeline({
  applications,
  today,
}: {
  applications: Application[];
  today: string;
}) {
  const stages = ACTIVE_STATUSES.map((status) => ({
    status,
    count: applications.filter((application) => application.status === status).length,
  }));
  const max = Math.max(1, ...stages.map((stage) => stage.count));

  const waiting = applications
    .flatMap(({ id, company, logoId, role, status, appliedDate }) =>
      status === "applied" && appliedDate ? [{ id, company, logoId, role, appliedDate }] : [],
    )
    .sort((a, b) => a.appliedDate.localeCompare(b.appliedDate))
    .slice(0, MAX_WAITING);

  return (
    <>
      <ul className="px-2 pb-3">
        {stages.map(({ status, count }) => (
          <li key={status}>
            <Link
              href={`/applications?view=table&status=${status}`}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-hover"
            >
              <span className="w-28 shrink-0">{APPLICATION_STATUSES[status]}</span>
              {/* The spare 2.5rem keeps the number beside the longest bar. */}
              <span className="flex flex-1 items-center gap-2.5">
                <span
                  className="h-5 max-h-6 rounded-r bg-application"
                  style={{ width: `calc((100% - 2.5rem) * ${count / max})` }}
                />
                <span className="text-lg font-semibold tabular-nums">{count}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {waiting.length > 0 && (
        <div className="border-t py-3">
          <h3 className="flex justify-between px-5 py-1.5 font-semibold">
            Waiting to hear back
            <span className="text-sm font-normal text-muted">Applied</span>
          </h3>
          <ul>
            {waiting.map(({ id, company, logoId, role, appliedDate }) => (
              <li key={id} className="flex items-center gap-3 px-5 py-2">
                <CompanyLogo company={company} logoId={logoId} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{company}</p>
                  <p className="truncate text-sm text-muted">{role}</p>
                </div>
                <span className="shrink-0 text-sm text-muted">
                  {formatRelative(appliedDate, today)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
