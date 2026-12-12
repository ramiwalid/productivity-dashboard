"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Application } from "@/db/schema";
import { formatDate } from "@/lib/dates";
import { getDescription } from "./actions";

/** The saved copy of the posting, loaded when it's first opened. */
export function JobDescription({ application }: { application: Application }) {
  const [text, setText] = useState<string | null>(null);
  const { id, postedDate } = application;

  async function load(section: HTMLElement) {
    try {
      setText((await getDescription(id)) ?? "There's no saved description.");
    } catch {
      setText("The description couldn't be loaded. Check that the app is running, then try again.");
    }
    requestAnimationFrame(() => section.scrollIntoView({ block: "center" }));
  }

  return (
    <details
      className="group rounded-xl border sm:col-span-6"
      onToggle={(event) => event.currentTarget.open && text === null && load(event.currentTarget)}
    >
      <summary className="flex list-none items-center gap-2 rounded-xl px-3 py-2.5 font-medium hover:bg-hover [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 text-muted group-open:rotate-90" aria-hidden />
        Job description
        {postedDate && (
          <span className="ml-auto font-normal text-muted">
            Posted {formatDate(postedDate, { month: "short", day: "numeric", year: "numeric" })}
          </span>
        )}
      </summary>
      <div
        tabIndex={0}
        role="region"
        aria-label="Job description"
        className="max-h-80 overflow-y-auto border-t px-4 py-3 break-words whitespace-pre-line"
      >
        {text ?? "Loading…"}
      </div>
    </details>
  );
}
