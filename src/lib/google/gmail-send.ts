import { parseEmailAddress } from "@/lib/mail-address";

function encodeHeaderValue(value: string) {
  if (/^[\x20-\x7E]*$/.test(value)) return value;
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

export function buildGmailRawMessage(input: {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  references?: string;
}) {
  const from = input.fromName
    ? `${encodeHeaderValue(input.fromName)} <${input.fromEmail}>`
    : input.fromEmail;
  const to = parseEmailAddress(input.to) || input.to.trim();
  const bodyB64 = Buffer.from(input.body, "utf8").toString("base64");

  const lines = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${encodeHeaderValue(input.subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
  ];
  if (input.inReplyTo) lines.push(`In-Reply-To: ${input.inReplyTo}`);
  if (input.references) lines.push(`References: ${input.references}`);
  lines.push("", bodyB64);
  const mime = lines.join("\r\n");
  return Buffer.from(mime, "utf8").toString("base64url");
}

export async function gmailSendRaw(
  accessToken: string,
  raw: string,
  threadId?: string,
) {
  const payload: { raw: string; threadId?: string } = { raw };
  if (threadId) payload.threadId = threadId;

  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) {
    throw new Error(formatGmailSendError(await res.text()));
  }
  return (await res.json()) as { id: string; threadId: string; labelIds?: string[] };
}

export async function gmailMessageHasSentLabel(
  accessToken: string,
  gmailId: string,
): Promise<boolean> {
  const url = new URL(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(gmailId)}`,
  );
  url.searchParams.set("format", "metadata");
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { labelIds?: string[] };
  return Boolean(data.labelIds?.includes("SENT"));
}

export function formatGmailSendError(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string; code?: number; errors?: { reason?: string }[] };
    };
    const msg = parsed.error?.message ?? raw;
    if (msg.includes("insufficientPermissions") || msg.includes("Insufficient Permission")) {
      return "Gmail send not allowed — reconnect Google in Settings and allow Send.";
    }
    if (msg.includes("rateLimitExceeded") || msg.includes("Quota exceeded")) {
      return "Gmail rate limit — wait a minute and try again.";
    }
    return msg.slice(0, 280);
  } catch {
    return raw.slice(0, 280);
  }
}

export function parseGmailThreadId(threadId: string) {
  const raw = threadId.startsWith("gmail-thread-")
    ? threadId.slice("gmail-thread-".length)
    : threadId;
  if (!raw || !/^[a-zA-Z0-9]+$/.test(raw)) return undefined;
  return raw;
}

export async function fetchGmailRfcMessageId(
  accessToken: string,
  gmailId: string,
): Promise<string | undefined> {
  const url = new URL(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(gmailId)}`,
  );
  url.searchParams.set("format", "metadata");
  url.searchParams.append("metadataHeaders", "Message-ID");
  url.searchParams.append("metadataHeaders", "References");

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return undefined;
  const data = (await res.json()) as {
    payload?: { headers?: { name: string; value: string }[] };
  };
  const mid = data.payload?.headers?.find(
    (h) => h.name.toLowerCase() === "message-id",
  )?.value;
  return mid?.trim();
}