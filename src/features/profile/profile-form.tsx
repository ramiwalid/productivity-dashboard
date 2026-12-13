"use client";

import { useState } from "react";
import { RecordForm, TextField } from "@/components/record-form";
import type { Profile } from "@/db/schema";
import { saveProfile } from "./actions";

const HALF = "sm:col-span-3";

export function ProfileForm({ profile }: { profile: Profile | undefined }) {
  const [saved, setSaved] = useState(false);
  return (
    <section
      className="card flex flex-col overflow-clip"
      aria-labelledby="about-heading"
      onChange={() => setSaved(false)}
    >
      <h2 id="about-heading" className="px-6 pt-5 text-xl font-semibold">
        About you
      </h2>
      <RecordForm
        saveLabel={saved ? "Saved" : "Save profile"}
        canCancel={false}
        onSave={saveProfile}
        onClose={() => setSaved(true)}
      >
        <TextField
          label="Full name"
          name="name"
          autoComplete="name"
          defaultValue={profile?.name}
          className={HALF}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={profile?.email}
          className={HALF}
        />
        <TextField
          label="Phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={profile?.phone}
          className={HALF}
        />
        <TextField
          label="Location"
          name="location"
          placeholder="Newark, NJ"
          defaultValue={profile?.location}
          className={HALF}
        />
        <TextField
          label="School"
          name="school"
          defaultValue={profile?.school}
          className={HALF}
        />
        <TextField
          label="Graduation"
          name="graduation"
          placeholder="May 2028"
          defaultValue={profile?.graduation}
          className={HALF}
        />
        <TextField
          label="Degree and major"
          name="major"
          placeholder="B.S. Computer Science"
          defaultValue={profile?.major}
        />
        <TextField
          label="LinkedIn"
          name="linkedin"
          inputMode="url"
          placeholder="linkedin.com/in/…"
          defaultValue={profile?.linkedin}
          className={HALF}
        />
        <TextField
          label="GitHub"
          name="github"
          inputMode="url"
          placeholder="github.com/…"
          defaultValue={profile?.github}
          className={HALF}
        />
        <TextField
          label="Website or portfolio"
          name="website"
          inputMode="url"
          defaultValue={profile?.website}
        />
      </RecordForm>
      <span role="status" className="sr-only">
        {saved && "Profile saved"}
      </span>
    </section>
  );
}
