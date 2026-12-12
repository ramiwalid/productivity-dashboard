"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/** A native dialog: the browser handles focus trapping, Escape and stacking. */
export function Modal({
  title,
  note,
  icon,
  onClose,
  children,
}: {
  title: string;
  /** A sentence under the title, read out when the dialog opens. */
  note?: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={note && `${titleId}-note`}
      onClose={onClose}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border bg-surface text-ink shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-center gap-3 px-6 pt-5">
        {icon}
        <h2 id={titleId} className="mr-auto min-w-0 text-2xl font-semibold break-words">
          {title}
        </h2>
        <button type="button" className="btn-icon -mr-2" aria-label="Close" onClick={onClose}>
          <X className="size-5" aria-hidden />
        </button>
      </div>
      {note && (
        <p id={`${titleId}-note`} className="px-6 pt-2 text-muted">
          {note}
        </p>
      )}
      {children}
    </dialog>
  );
}
