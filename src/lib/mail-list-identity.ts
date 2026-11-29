import { parseEmailAddress } from "@/lib/mail-address";
import { lookupSenderPhoto } from "@/lib/sender-photo-cache";
import type { MailFolder, MailMessage } from "@/lib/mail-messages-storage";

export function parseToField(to: string): { name: string; email: string } {
  const raw = to.trim();
  const email = parseEmailAddress(raw);
  const nameFromHeader = raw.replace(/<[^>]+>/, "").replace(/\"/g, "").trim();
  const name =
    nameFromHeader && !nameFromHeader.includes("@")
      ? nameFromHeader
      : email.split("@")[0] ?? raw;
  return { name, email };
}

/** Gmail-style list row: Sent shows recipient; Inbox shows sender. */
export function mailListRowIdentity(
  message: MailMessage,
  folder: MailFolder,
  myEmail?: string,
): { name: string; email: string; photoUrl?: string } {
  const me = myEmail ? parseEmailAddress(myEmail) : "";

  if (folder === "sent") {
    const to = parseToField(message.to);
    const photo = lookupSenderPhoto(to.email);
    return {
      name: to.name ? `To: ${to.name}` : `To: ${to.email}`,
      email: to.email,
      photoUrl: photo,
    };
  }

  const from = parseEmailAddress(message.fromEmail);
  const isMe = me && from === me;
  return {
    name: isMe ? "me" : message.fromName,
    email: message.fromEmail,
    photoUrl: message.fromPhotoUrl,
  };
}