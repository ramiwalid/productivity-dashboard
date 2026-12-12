"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Segmented } from "@/components/segmented";
import type { Application } from "@/db/schema";
import { createApplication, findApplication } from "@/features/applications/actions";
import { type ApplicationDraft, readPosting } from "./actions";
import { cleanJobUrl } from "./links";

const STATUSES = { saved: "Saved for later", applied: "Already applied" };

/** Paste a link and the posting is read, filled in and saved. */
export function AddApplication({
  onAdded,
  onDuplicate,
  onReview,
  onManual,
}: {
  onAdded: (application: Application) => void;
  onDuplicate: (application: Application) => void;
  /** The posting could only be partly read, so the person has to finish it. */
  onReview: (draft: ApplicationDraft) => void;
  onManual: () => void;
}) {
  const [status, setStatus] = useState<keyof typeof STATUSES>("saved");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);

  function fail(message: string) {
    setError(message);
    // Ready for another link to be pasted over this one.
    input.current?.select();
  }

  // Closing the dialog while a posting is being read cancels adding it.
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function add(link: string) {
    if (pending) return;
    if (!cleanJobUrl(link)) {
      return fail("That doesn't look like a web link. Copy it from your browser's address bar.");
    }
    setError(null);
    setPending(true);
    try {
      const result = await readPosting(link, status);
      if (!open.current) return;
      if (result.kind === "draft") {
        const added = result.complete && (await createApplication(result.draft));
        if (added && added.ok) onAdded(added.application);
        else onReview(result.draft);
        return;
      }
      const existing = result.kind === "duplicate" && (await findApplication(result.id));
      if (existing) return onDuplicate(existing);
      fail(
        result.kind === "busy"
          ? "This site is busy. Wait a few seconds, then press Add application again."
          : "That link can't be opened. Check it, or enter the details by hand.",
      );
    } catch {
      fail("That didn't go through. Check that the app is running, then try again.");
    }
    setPending(false);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    add(String(new FormData(event.currentTarget).get("link")));
  }

  return (
    <form noValidate onSubmit={submit}>
      <div className="flex flex-col gap-5 px-6 py-5">
        <div>
          <label htmlFor={id} className="mb-1 block font-medium">
            Link to the job posting
          </label>
          <input
            ref={input}
            id={id}
            name="link"
            inputMode="url"
            autoComplete="off"
            placeholder="https://"
            className="field"
            readOnly={pending}
            aria-invalid={Boolean(error)}
            aria-describedby={`${id}-help`}
            data-autofocus
            onPaste={(event) => {
              const text = event.clipboardData.getData("text").trim();
              // Only a whole link starts right away, not one being pieced together.
              const field = event.currentTarget;
              const replacesAll = field.selectionEnd! - field.selectionStart! === field.value.length;
              if (!replacesAll || !/^https?:\/\/\S+$/i.test(text)) return;
              event.preventDefault();
              field.value = text;
              add(text);
            }}
          />
          <p
            id={`${id}-help`}
            role={error ? "alert" : undefined}
            className={`mt-2 ${error ? "text-danger" : "text-muted"}`}
          >
            {error ??
              "The company, logo, role, location, pay and dates are filled in from the posting."}
          </p>
        </div>
        <div className="flex">
          <Segmented label="Status" options={STATUSES} value={status} onChange={setStatus} />
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t px-6 py-3">
        <button type="button" className="btn mr-auto" onClick={onManual}>
          Enter details by hand
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <LoaderCircle className="size-5 motion-safe:animate-spin" aria-hidden />}
          {pending ? "Reading the posting…" : "Add application"}
        </button>
        <span role="status" className="sr-only">
          {pending && "Reading the posting"}
        </span>
      </div>
    </form>
  );
}
