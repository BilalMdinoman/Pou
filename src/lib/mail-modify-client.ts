import { gmailUserError } from "@/lib/gmail-user-error";
import { loadMailMessages, moveThreadsLocal } from "@/lib/mail-messages-storage";

export type MailMoveAction = "trash" | "archive" | "inbox";

export async function moveMailThreads(
  workspaceId: string,
  threadIds: string[],
  action: MailMoveAction,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const ids = [...new Set(threadIds.filter(Boolean))];
  if (!ids.length) return { ok: true };
  const wanted = new Set(ids);
  const gmailIds = [
    ...new Set(
      loadMailMessages()
        .filter(
          (m) =>
            m.workspaceId === workspaceId &&
            wanted.has(m.threadId) &&
            Boolean(m.gmailId),
        )
        .map((m) => m.gmailId!),
    ),
  ];

  if (gmailIds.length) {
    const res = await fetch("/api/mail/modify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceId, gmailIds, action }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      return { ok: false, error: gmailUserError(data.error, res.status) };
    }
  }
  moveThreadsLocal(workspaceId, ids, action);
  return { ok: true };
}

export async function syncThreadReadState(
  workspaceId: string,
  threadId: string,
  read: boolean,
) {
  const gmailIds = [
    ...new Set(
      loadMailMessages()
        .filter(
          (m) =>
            m.workspaceId === workspaceId &&
            m.threadId === threadId &&
            Boolean(m.gmailId),
        )
        .map((m) => m.gmailId!),
    ),
  ];
  if (!gmailIds.length) return;
  await fetch("/api/mail/modify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      workspaceId,
      gmailIds,
      action: read ? "read" : "unread",
    }),
  }).catch(() => undefined);
}
