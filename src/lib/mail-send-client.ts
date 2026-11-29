export type SendMailInput = {
  workspaceId: string;
  to: string;
  subject: string;
  body: string;
  threadId?: string;
  replyToGmailId?: string;
  replyToRfcMessageId?: string;
};

export type SendMailResult =
  | { ok: true; gmailId: string; gmailThreadId: string }
  | { ok: false; error: string };

export async function sendMailViaGmail(
  input: SendMailInput,
): Promise<SendMailResult> {
  const res = await fetch("/api/mail/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as {
    error?: string;
    gmailId?: string;
    gmailThreadId?: string;
  };
  if (!res.ok || data.error || !data.gmailId || !data.gmailThreadId) {
    return { ok: false, error: data.error ?? `Send failed (${res.status})` };
  }
  return {
    ok: true,
    gmailId: data.gmailId,
    gmailThreadId: data.gmailThreadId,
  };
}