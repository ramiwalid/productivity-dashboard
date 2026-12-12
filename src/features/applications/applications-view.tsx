"use client";

import { useOptimistic, useTransition } from "react";
import { Briefcase } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { FilterSelect } from "@/components/filter-select";
import { SearchInput } from "@/components/search-input";
import { Segmented } from "@/components/segmented";
import type { Application } from "@/db/schema";
import { APPLICATION_STATUSES, APPLICATION_TYPES, type ApplicationStatus } from "@/lib/options";
import { useUrlState } from "@/lib/use-url-state";
import { setApplicationStatus } from "./actions";
import { ApplicationBoard } from "./application-board";
import { ApplicationTable } from "./application-table";

const VIEWS = { board: "Board", table: "Table" };

export type ApplicationsProps = {
  applications: Application[];
  today: string;
  onStatusChange: (id: number, status: ApplicationStatus) => void;
};

export function ApplicationsView({
  applications,
  today,
}: {
  applications: Application[];
  today: string;
}) {
  const [params, update] = useUrlState();
  const view = params.get("view") === "table" ? "table" : "board";
  const query = params.get("q") ?? "";
  const type = params.get("type") ?? "";
  // The board already separates statuses, so only the table filters by them.
  const status = view === "table" ? (params.get("status") ?? "") : "";

  const [, startTransition] = useTransition();
  const [current, applyStatus] = useOptimistic(
    applications,
    (list, change: { id: number; status: ApplicationStatus }) =>
      list.map((item) => (item.id === change.id ? { ...item, status: change.status } : item)),
  );

  function onStatusChange(id: number, next: ApplicationStatus) {
    startTransition(async () => {
      applyStatus({ id, status: next });
      await setApplicationStatus(id, next);
    });
  }

  const needle = query.trim().toLowerCase();
  const filtered = current.filter(
    (item) =>
      (!type || item.type === type) &&
      (!status || item.status === status) &&
      [item.company, item.role, item.location].some((text) =>
        text?.toLowerCase().includes(needle),
      ),
  );
  const props = { applications: filtered, today, onStatusChange };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-semibold tracking-tight">Applications</h1>
        <SearchInput
          label="Search company, role or location"
          value={query}
          onChange={(value) => update({ q: value })}
        />
        <FilterSelect
          label="Filter by type"
          all="All types"
          options={APPLICATION_TYPES}
          value={type}
          onChange={(value) => update({ type: value })}
        />
        {view === "table" && (
          <FilterSelect
            label="Filter by status"
            all="All statuses"
            options={APPLICATION_STATUSES}
            value={status}
            onChange={(value) => update({ status: value })}
          />
        )}
        <Segmented
          label="View"
          options={VIEWS}
          value={view}
          onChange={(next) => update({ view: next === "board" ? null : next })}
        />
      </div>
      {applications.length === 0 && view === "table" ? (
        <div className="card flex flex-1 flex-col">
          <EmptyState icon={Briefcase} title="No applications yet">
            Add a role you&apos;re interested in to start tracking it.
          </EmptyState>
        </div>
      ) : applications.length > 0 && filtered.length === 0 ? (
        <div className="card px-4 py-12 text-center text-muted">
          No applications match these filters.{" "}
          <button
            className="font-medium text-ink underline"
            onClick={() => update({ q: null, type: null, status: null })}
          >
            Clear filters
          </button>
        </div>
      ) : view === "table" ? (
        <ApplicationTable {...props} />
      ) : (
        <ApplicationBoard {...props} />
      )}
    </>
  );
}
