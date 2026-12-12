"use client";

import { NotesField, RecordForm, SelectField, TextField } from "@/components/record-form";
import type { Application } from "@/db/schema";
import { APPLICATION_STATUSES, APPLICATION_TYPES } from "@/lib/options";
import type { ApplicationDraft } from "@/features/job-import/actions";
import { createApplication, deleteApplication, updateApplication } from "./actions";
import { JobDescription } from "./job-description";

export function ApplicationForm({
  application,
  draft,
  justAdded = false,
  onClose,
}: {
  /** The application to edit. Leave out to add a new one. */
  application?: Application;
  /** Details read from a posting, to finish before adding. */
  draft?: ApplicationDraft;
  /** It was saved moments ago, so there's nothing to cancel. */
  justAdded?: boolean;
  onClose: () => void;
}) {
  const initial: Partial<Application> | undefined = application ?? draft;
  return (
    <RecordForm
      saveLabel={justAdded ? "Done" : application ? "Save changes" : "Add application"}
      canCancel={!justAdded}
      onSave={(values) =>
        application
          ? updateApplication(application.id, values)
          : createApplication({
              ...values,
              description: draft?.description,
              postedDate: draft?.postedDate ?? "",
              logoId: draft?.logoId ?? "",
            })
      }
      onDelete={application && (() => deleteApplication(application.id))}
      onClose={onClose}
    >
      <TextField
        label="Company"
        name="company"
        defaultValue={initial?.company}
        className="sm:col-span-3"
        data-autofocus={!draft?.company || undefined}
      />
      <TextField
        label="Role"
        name="role"
        defaultValue={initial?.role}
        className="sm:col-span-3"
        data-autofocus={Boolean(draft?.company) || undefined}
      />
      <SelectField
        label="Type"
        name="type"
        options={APPLICATION_TYPES}
        defaultValue={initial?.type ?? "internship"}
        className="sm:col-span-3"
      />
      <SelectField
        label="Status"
        name="status"
        options={APPLICATION_STATUSES}
        defaultValue={initial?.status ?? "saved"}
        className="sm:col-span-3"
      />
      <TextField
        label="Apply by"
        name="deadline"
        type="date"
        defaultValue={initial?.deadline}
        className="sm:col-span-3"
      />
      <TextField
        label="Applied on"
        name="appliedDate"
        type="date"
        defaultValue={initial?.appliedDate}
        className="sm:col-span-3"
      />
      <TextField
        label="Next step"
        name="nextStep"
        placeholder="Phone screen, take-home due…"
        defaultValue={initial?.nextStep}
      />
      <TextField
        label="Next step date"
        name="nextStepDate"
        type="date"
        defaultValue={initial?.nextStepDate}
        className="sm:col-span-3"
      />
      <TextField
        label="Time (optional)"
        name="nextStepTime"
        type="time"
        defaultValue={initial?.nextStepTime}
        className="sm:col-span-3"
      />
      <TextField
        label="Location"
        name="location"
        defaultValue={initial?.location}
        className="sm:col-span-3"
      />
      <TextField
        label="Pay"
        name="salary"
        defaultValue={initial?.salary}
        className="sm:col-span-3"
      />
      <TextField
        label="Job posting link"
        name="url"
        inputMode="url"
        defaultValue={initial?.url}
      />
      {application?.hasDescription && <JobDescription application={application} />}
      <NotesField defaultValue={initial?.notes} />
    </RecordForm>
  );
}
