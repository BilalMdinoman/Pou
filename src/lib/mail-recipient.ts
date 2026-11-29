import { parseEmailAddress } from "@/lib/mail-address";
import type { MailMessage } from "@/lib/mail-messages-storage";

export function resolveReplyRecipient(
  thread: MailMessage[],
  myEmail: string,
): { name: string; email: string } {
  const me = parseEmailAddress(myEmail);
  if (!thread.length) return { name: "", email: "" };

  for (let i = thread.length - 1; i >= 0; i--) {
    const m = thread[i]!;
    const from = parseEmailAddress(m.fromEmail);
    if (from && from.includes("@") && from !== me) {
      return { name: m.fromName || from, email: from };
    }
  }

  const head = thread[0]!;
  const from = parseEmailAddress(head.fromEmail);
  if (from && from !== me) {
    return { name: head.fromName, email: from };
  }

  const toField = head.to ?? "";
  const to = parseEmailAddress(toField);
  if (to && to.includes("@")) {
    const nameFromHeader = toField.replace(/<[^>]+>/, "").trim();
    return { name: nameFromHeader || to, email: to };
  }

  return { name: head.fromName, email: from };
}