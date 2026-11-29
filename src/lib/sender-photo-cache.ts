const KEY = "pou-sender-photos-v2";

function isGenericGoogleMark(url: string) {
  return /default-user|\/a\/default|\/images\/branding|googlelogo|cleardot|s2\/photos\/profile|AAAAAAAAAAI|-XdUIqdMkCWA/i.test(
    url,
  );
}

/** Saved contact portrait or a resolved People/Gravatar/brand URL. */
export function isContactPhotoUrl(url: string): boolean {
  const t = url.trim();
  if (/^data:image\//i.test(t) || t.startsWith("blob:")) return true;
  if (!/^https?:\/\//i.test(t)) return false;
  if (isGenericGoogleMark(t)) return false;
  if (/google\.com\/s2\/favicons/i.test(t)) {
    return !/domain=(?:www\.)?(?:google|gmail|googlemail)\.com/i.test(t);
  }
  return true;
}

/** Message-header photos: only real profile hosts, never a newsletter image or the Google G. */
export function isUsableAvatarUrl(url: string): boolean {
  const t = url.trim();
  if (!isContactPhotoUrl(t)) return false;
  if (/^data:image\//i.test(t) || t.startsWith("blob:")) return true;
  if (/gravatar\.com\/avatar/i.test(t)) return true;
  if (/googleusercontent\.com/i.test(t)) return /\/a\/|\/a-\//i.test(t);
  return false;
}

function load(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function save(cache: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* avatar cache is optional */
  }
}

export function rememberSenderPhoto(fromEmail: string, url: string) {
  if (!isContactPhotoUrl(url)) return;
  const email = fromEmail.trim().toLowerCase();
  if (!email.includes("@")) return;
  const cache = load();
  cache[email] = url.trim();
  save(cache);
}

export function lookupSenderPhoto(
  fromEmail: string,
  messagePhotoUrl?: string,
): string | undefined {
  const fromMsg = messagePhotoUrl?.trim();
  if (fromMsg && isUsableAvatarUrl(fromMsg)) return fromMsg;
  const email = fromEmail.trim().toLowerCase();
  if (!email.includes("@")) return undefined;
  const cached = load()[email];
  if (cached && isContactPhotoUrl(cached)) return cached;
  return undefined;
}
