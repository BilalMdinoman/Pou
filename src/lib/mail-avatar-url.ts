import { parseEmailAddress } from "@/lib/mail-address";

/** Same-origin proxy so `<img>` can load Google's profile photo without hotlink blocks. */
export function googleProfileAvatarProxy(fromEmail: string): string | undefined {
  const email = parseEmailAddress(fromEmail);
  if (!email.includes("@")) return undefined;
  return `/api/mail/avatar?email=${encodeURIComponent(email)}`;
}