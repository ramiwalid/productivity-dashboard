"use client";

import { useState } from "react";
import { useEditor } from "@/components/editor-provider";
import type { Application } from "@/db/schema";
import { formatRelative, formatTime } from "@/lib/dates";
import {
  ACTIVE_STATUSES,
  APPLICATION_STATUSES,
  APPLICATION_TYPES,
  type ApplicationStatus,
  isActive,
} from "@/lib/options";
import type { ApplicationsProps } from "./applications-view";
import { CompanyLogo } from "./company-logo";

const DESCRIPTIONS: Record<(typeof ACTIVE_STATUSES)[number], string> = {
  saved: "Roles you want to apply to.",
  applied: "Sent, and waiting to hear back.",
  assessment: "Online tests and take-home projects.",
  interviewing: "Phone screens through final rounds.",
  offer: "Offers to weigh up.",
};

const COLUMNS: {
  label: string;
  statuses: readonly ApplicationStatus[];
  /** Shown while the column is empty. */
  description: string;
}[] = [
  ...ACTIVE_STATUSES.map((status) => ({
    label: APPLICATION_STATUSES[status],
    statuses: [status],
    description: DESCRIPTIONS[status],
  })),
  { label: "Rejected", statuses: ["rejected"], description: "Not this time." },
  { label: "Closed", statuses: ["accepted", "withdrawn"], description: "Accepted or withdrawn." },
];

/** The status a card gets when it's dropped in a column. */
function statusAfterDrop(card: Application, statuses: readonly ApplicationStatus[]) {
  if (statuses.length === 1) return statuses[0];
  return card.status === "offer" ? "accepted" : "withdrawn";
}

/** Drag cards between stages, or open one to change its status in the form. */
export function ApplicationBoard({ applications, today, onStatusChange }: ApplicationsProps) {
  const [dragging, setDragging] = useState<Application | null>(null);
  const [over, setOver] = useState<string | null>(null);

  return (
    <div className="-mx-4 flex flex-1 snap-x scroll-px-4 gap-3 overflow-x-auto px-4 md:-mx-8 md:scroll-px-8 md:px-8">
      {COLUMNS.map(({ label, statuses, description }) => {
        const cards = applications.filter((item) => statuses.includes(item.status));
        const canDrop = dragging !== null && !statuses.includes(dragging.status);

        return (
          <section
            key={label}
            aria-label={label}
            onDragOver={(event) => {
              if (!canDrop) return;
              event.preventDefault();
              setOver(label);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(null);
            }}
            onDrop={(event) => {
              event.preventDefault();
              if (canDrop) onStatusChange(dragging.id, statusAfterDrop(dragging, statuses));
              // The card moves to a new column, so its own drag-end event never fires.
              setDragging(null);
              setOver(null);
            }}
            className={`flex min-h-96 w-72 shrink-0 snap-start flex-col rounded-2xl border p-2.5 xl:w-auto xl:min-w-38 xl:flex-1 ${
              over === label && canDrop ? "border-application bg-application-soft" : "bg-surface/60"
            }`}
          >
            <h2 className="flex items-center justify-between px-2 pt-1 pb-3 text-lg font-semibold xl:max-[1400px]:px-1 xl:max-[1400px]:text-base">
              {label}
              <span className="min-w-7 rounded-full bg-hover px-2 text-center text-base tabular-nums">
                {cards.length}
              </span>
            </h2>
            {cards.length === 0 && <p className="px-2 text-muted">{description}</p>}
            <ul className="flex flex-1 flex-col gap-2.5">
              {cards.map((item) => (
                <BoardCard
                  key={item.id}
                  application={item}
                  today={today}
                  onDragStart={() => setDragging(item)}
                  onDragEnd={() => {
                    setDragging(null);
                    setOver(null);
                  }}
                />
              ))}
            </ul>
            {/* Only Closed holds more than one status, so say which one a drop will set. */}
            {statuses.length > 1 && canDrop && (
              <p className="px-2 py-1.5 text-muted">
                Drop here to mark as {statusAfterDrop(dragging, statuses)}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function BoardCard({
  application,
  today,
  onDragStart,
  onDragEnd,
}: {
  application: Application;
  today: string;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const { openApplication } = useEditor();
  const when = keyDate(application, today);

  return (
    <li
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", application.company);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
    >
      <button
        type="button"
        onClick={() => openApplication(application)}
        className="card w-full rounded-xl p-3.5 text-left shadow-sm hover:border-muted/60"
      >
        {/* The name moves under the logo when its longest word won't fit beside it. */}
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
          <CompanyLogo company={application.company} logoId={application.logoId} />
          <span className="min-w-0 grow basis-[min-content] text-lg leading-tight font-semibold break-words">
            {application.company}
          </span>
        </span>
        <span className="mt-2.5 block leading-snug font-medium break-words">{application.role}</span>
        <span className="mt-1 block text-sm text-muted">{APPLICATION_TYPES[application.type]}</span>
        {application.location && (
          <span className="block text-sm text-muted">{application.location}</span>
        )}
        {when && (
          <span className={`mt-2 block border-t pt-2 text-sm ${when.className ?? ""}`}>
            {when.text}
          </span>
        )}
      </button>
    </li>
  );
}

const LATE = "font-medium text-danger";
const OUTCOMES: Partial<Record<ApplicationStatus, string>> = {
  accepted: "font-medium text-success",
  rejected: "font-medium text-danger",
};

/** The one date or outcome worth showing on a card, given where the application stands. */
function keyDate(
  application: Application,
  today: string,
): { text: string; className?: string } | null {
  const { status, nextStep, nextStepDate, nextStepTime, deadline, appliedDate } = application;
  if (!isActive(status)) {
    return { text: APPLICATION_STATUSES[status], className: OUTCOMES[status] };
  }
  if (nextStepDate) {
    const time = nextStepTime ? `, ${formatTime(nextStepTime)}` : "";
    return {
      text: `${nextStep ?? "Next step"}: ${formatRelative(nextStepDate, today)}${time}`,
      className: nextStepDate < today ? LATE : undefined,
    };
  }
  if (status === "saved") {
    if (!deadline) return null;
    return {
      text: `Apply by: ${formatRelative(deadline, today)}`,
      className: deadline < today ? LATE : undefined,
    };
  }
  return appliedDate ? { text: `Applied: ${formatRelative(appliedDate, today)}` } : null;
}
