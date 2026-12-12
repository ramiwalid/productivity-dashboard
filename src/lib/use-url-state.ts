"use client";

import { useSearchParams } from "next/navigation";

/**
 * View settings kept in the URL, so reloads, bookmarks and links from other
 * pages restore them. Changes are instant because they skip the server.
 */
export function useUrlState() {
  const params = useSearchParams();

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  return [params, update] as const;
}
