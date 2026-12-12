"use client";

import {
  type ComponentProps,
  type ReactNode,
  createContext,
  use,
  useId,
  useState,
  useTransition,
} from "react";
import type { FieldErrors, SaveResult } from "@/lib/validation";

const ErrorsContext = createContext<FieldErrors>({});

/** The shared shell for add/edit forms: saving, deleting and error display. */
export function RecordForm({
  saveLabel,
  canCancel = true,
  onSave,
  onDelete,
  onClose,
  children,
}: {
  saveLabel: string;
  canCancel?: boolean;
  onSave: (values: Record<string, FormDataEntryValue>) => Promise<SaveResult>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<SaveResult>) {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) onClose();
        else setErrors(result.errors);
      } catch {
        setErrors({ form: "That didn't go through. Check that the app is running, then try again." });
      }
    });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        run(() => onSave(values));
      }}
    >
      <ErrorsContext value={errors}>
        <div className="grid gap-x-4 gap-y-4 px-6 py-5 sm:grid-cols-6">{children}</div>
      </ErrorsContext>
      {errors.form && (
        <p role="alert" className="px-6 pb-3 text-sm text-danger">
          {errors.form}
        </p>
      )}
      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-surface px-6 py-3">
        {onDelete && (
          <button
            type="button"
            disabled={pending}
            className="btn mr-auto text-danger"
            onBlur={() => setConfirming(false)}
            onClick={() => {
              if (!confirming) return setConfirming(true);
              run(async () => {
                await onDelete();
                return { ok: true };
              });
            }}
          >
            {confirming ? "Delete permanently?" : "Delete"}
          </button>
        )}
        {canCancel && (
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {saveLabel}
        </button>
      </div>
    </form>
  );
}

type FieldShell = { label: string; name: string; className?: string };

function Field({
  label,
  name,
  className = "sm:col-span-6",
  children,
}: FieldShell & {
  children: (props: {
    id: string;
    name: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const id = useId();
  const error = use(ErrorsContext)[name];
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
      </label>
      {children({
        id,
        name,
        "aria-invalid": Boolean(error),
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  name,
  className,
  defaultValue,
  ...input
}: FieldShell & Omit<ComponentProps<"input">, "defaultValue"> & { defaultValue?: string | null }) {
  return (
    <Field label={label} name={name} className={className}>
      {(props) => (
        <input {...props} {...input} defaultValue={defaultValue ?? ""} className="field" />
      )}
    </Field>
  );
}

export function SelectField({
  label,
  name,
  className,
  options,
  defaultValue,
}: FieldShell & { options: Record<string, string>; defaultValue: string }) {
  return (
    <Field label={label} name={name} className={className}>
      {(props) => (
        <select {...props} defaultValue={defaultValue} className="field">
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

export function NotesField({ defaultValue }: { defaultValue?: string | null }) {
  return (
    <Field label="Notes" name="notes">
      {(props) => (
        <textarea
          {...props}
          rows={3}
          defaultValue={defaultValue ?? ""}
          className="field h-auto py-2"
        />
      )}
    </Field>
  );
}
