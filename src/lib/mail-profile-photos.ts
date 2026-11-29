/** Drop leftover demo portraits (pravatar) so the UI shows a letter instead. */
export function usableProfilePhoto(url?: string | null): string | undefined {
  const t = url?.trim();
  if (!t) return undefined;
  if (/pravatar\.cc/i.test(t)) return undefined;
  if (/googlelogo|\/images\/branding|s2\/favicons\?domain=(?:www\.)?(?:google|gmail|googlemail)\.com/i.test(t)) {
    return undefined;
  }
  return t;
}
