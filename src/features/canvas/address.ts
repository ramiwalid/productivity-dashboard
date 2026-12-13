/**
 * The Canvas site behind any link to it, or null if it isn't a secure web
 * address. A token is as good as a password, so http isn't accepted.
 */
export function canvasOrigin(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const link = /^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(link)) return null;
  const { protocol, hostname, origin } = new URL(link);
  return protocol === "https:" && /\.[a-z]{2,}$/i.test(hostname) ? origin : null;
}
