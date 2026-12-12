"use client";

import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { useEditor } from "@/components/editor-provider";
import type { Application } from "@/db/schema";
import { formatRelative, formatTime } from "@/lib/dates";
import {
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  type ApplicationStatus,
  keysOf,
} from "@/lib/options";
import { useUrlState } from "@/lib/use-url-state";
import type { ApplicationsProps } from "./applications-view";
import { CompanyLogo } from "./company-logo";

const STATUS_ORDER = keysOf(APPLICATION_STATUSES);

const COLUMNS: {
  key: string;
  label: string;
  /** What to sort by. Rows without a value always go last. */
  value: (application: Application) => string | number | null;
  className?: string;
}[] = [
  { key: "company", label: "Company", value: (a) => a.company.toLowerCase() },
  { key: "status", label: "Status", value: (a) => STATUS_ORDER.indexOf(a.status) },
  { key: "type", label: "Type", value: (a) => a.type, className: "hidden md:table-cell" },
  {
    key: "location",
    label: "Location",
    value: (a) => a.location?.toLowerCase() ?? null,
    className: "hidden lg:table-cell",
  },
  {
    key: "applied",
    label: "Applied",
    value: (a) => a.appliedDate,
    className: "hidden sm:table-cell",
  },
  { key: "next", label: "Next step", value: (a) => a.nextStepDate, className: "hidden md:table-cell" },
];
const classFor = (key: string) => COLUMNS.find((column) => column.key === key)?.className ?? "";

export function ApplicationTable({ applications, today, onStatusChange }: ApplicationsProps) {
  const { openApplication } = useEditor();
  const [params, update] = useUrlState();
  // "company" sorts up, "-company" sorts down, nothing keeps latest activity first.
  const sort = params.get("sort") ?? "";
  const descending = sort.startsWith("-");
  const column = COLUMNS.find(({ key }) => key === sort.replace("-", ""));

  const rows = column
    ? applications.toSorted((a, b) => {
        const left = column.value(a);
        const right = column.value(b);
        if (left === null || right === null) return Number(left === null) - Number(right === null);
        const order = left < right ? -1 : left > right ? 1 : 0;
        return descending ? -order : order;
      })
    : applications;

  return (
    <div className="card relative overflow-x-auto">
      <table className="w-full text-left">
        <thead className="border-b">
          <tr>
            {COLUMNS.map(({ key, label, className = "" }) => {
              const active = column?.key === key;
              const Arrow = descending ? ArrowDown : ArrowUp;
              return (
                <th
                  key={key}
                  scope="col"
                  aria-sort={active ? (descending ? "descending" : "ascending") : undefined}
                  className={`px-3 py-3.5 sm:px-5 font-medium text-muted ${className}`}
                >
                  <button
                    className="inline-flex items-center gap-1 whitespace-nowrap hover:text-ink"
                    onClick={() => update({ sort: active && !descending ? `-${key}` : key })}
                  >
                    {label}
                    {active && <Arrow className="size-3.5" aria-hidden />}
                  </button>
                </th>
              );
            })}
            <th scope="col">
              <span className="sr-only">Posting</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((item) => (
            <tr key={item.id} className="hover:bg-hover/60">
              <td className="px-3 py-3.5 sm:px-5">
                <button
                  className="flex items-center gap-3 text-left"
                  onClick={() => openApplication(item)}
                >
                  <CompanyLogo company={item.company} logoId={item.logoId} />
                  <span>
                    <span className="block text-lg leading-snug font-medium">{item.company}</span>
                    <span className="block text-muted">{item.role}</span>
                  </span>
                </button>
              </td>
              <td className="px-3 py-3.5 sm:px-5">
                <select
                  aria-label={`Status for ${item.company}`}
                  className="field w-auto"
                  value={item.status}
                  onChange={(event) =>
                    onStatusChange(item.id, event.target.value as ApplicationStatus)
                  }
                >
                  {Object.entries(APPLICATION_STATUSES).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </td>
              <td className={`px-3 py-3.5 sm:px-5 whitespace-nowrap ${classFor("type")}`}>
                {APPLICATION_TYPES[item.type]}
              </td>
              <td className={`px-3 py-3.5 sm:px-5 ${classFor("location")}`}>{item.location}</td>
              <td className={`px-3 py-3.5 sm:px-5 whitespace-nowrap tabular-nums ${classFor("applied")}`}>
                {item.appliedDate && formatRelative(item.appliedDate, today)}
              </td>
              <td className={`px-3 py-3.5 sm:px-5 ${classFor("next")}`}>
                {item.nextStepDate && (
                  <>
                    <span className="block">{item.nextStep ?? "Next step"}</span>
                    <span className="block text-muted tabular-nums">
                      {formatRelative(item.nextStepDate, today)}
                      {item.nextStepTime && `, ${formatTime(item.nextStepTime)}`}
                    </span>
                  </>
                )}
              </td>
              <td className="pr-3 text-right">
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-icon"
                    aria-label={`Open ${item.company} posting`}
                  >
                    <ExternalLink className="size-5" aria-hidden />
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
