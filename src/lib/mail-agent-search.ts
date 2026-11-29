import {
  loadMailMessages,
  upsertGmailMessages,
  type MailMessage,
} from "@/lib/mail-messages-storage";

function matchesQuery(message: MailMessage, query: string) {
  const hay = [
    message.fromName,
    message.fromEmail,
    message.to,
    message.subject,
    message.preview,
    message.body,
  ]
    .join("\n")
    .toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

function slim(message: MailMessage) {
  return {
    id: message.id,
    threadId: message.threadId,
    folder: message.folder,
    fromName: message.fromName,
    fromEmail: message.fromEmail,
    to: message.to,
    subject: message.subject,
    receivedAt: message.receivedAt,
    unread: message.unread,
    body: message.body.slice(0, 4000),
  };
}

/** Synced mail first, then live Gmail so a message that just arrived is included. */
export async function searchMailForAgent(workspaceId: string, query: string) {
  const q = query.trim();
  const local = loadMailMessages().filter(
    (m) =>
      m.workspaceId === workspaceId &&
      !(m.gmailLabelIds ?? []).includes("TRASH") &&
      matchesQuery(m, q),
  );

  let live: MailMessage[] = [];
  let liveError: string | undefined;
  try {
    const res = await fetch("/api/mail/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, query: q }),
    });
    const data = (await res.json()) as {
      messages?: MailMessage[];
      error?: string;
    };
    if (!res.ok) liveError = data.error ?? "Live Gmail search failed";
    else live = data.messages ?? [];
  } catch (e) {
    liveError = e instanceof Error ? e.message : "Live Gmail search failed";
  }

  const byAccount = new Map<string, MailMessage[]>();
  for (const message of live) {
    const list = byAccount.get(message.accountId) ?? [];
    list.push(message);
    byAccount.set(message.accountId, list);
  }
  for (const [accountId, messages] of byAccount) {
    upsertGmailMessages(workspaceId, accountId, messages);
  }

  const byId = new Map<string, MailMessage>();
  for (const message of [...local, ...live]) {
    const prev = byId.get(message.id);
    if (!prev || message.body.length > prev.body.length) byId.set(message.id, message);
  }

  const messages = [...byId.values()]
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .slice(0, 6)
    .map(slim);

  return {
    ok: true as const,
    query: q,
    count: messages.length,
    liveChecked: !liveError,
    ...(liveError ? { liveError } : {}),
    messages,
    note:
      messages.length > 0
        ? "These are real synced and live Gmail messages. Summarize them. Do not say sync is disabled."
        : "No matching email in synced mail or live Gmail.",
  };
}
