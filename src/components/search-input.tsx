"use client";

import { useState } from "react";

/**
 * A search box whose value lives in the URL. The URL updates a moment after
 * each keystroke, so the text being typed is kept here until focus leaves.
 */
export function SearchInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      className="field sm:w-88"
      value={draft ?? value}
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(event.target.value);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
