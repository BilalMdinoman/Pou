import type { MailMessage, MailFolder } from "@/lib/mail-messages-storage";
import type { MailGmailAttachment } from "@/lib/mail-gmail-types";
import { plainTextFromHtml } from "@/lib/mail-html";
import {
  decodeMailPlainBody,
  formatMailListPreview,
} from "@/lib/mail-sanitize";
import { extractSenderPhotoFromHtml } from "@/lib/mail-sender-photo";
import { parseEmailAddress } from "@/lib/mail-address";

const GMAIL_CONCURRENCY = 3;
const RETRY_DELAY_MS = 1200;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function gmailFetch(
  accessToken: string,
  url: string,
  attempt = 0,
): Promise<Response> {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 429 && attempt < 4) {
    await sleep(RETRY_DELAY_MS * (attempt + 1));
    return gmailFetch(accessToken, url, attempt + 1);
  }
  return res;
}

export type GmailDraftImport = {
  id: string;
  to: string;
  subject: string;
  body: string;
};

/** List previews stay short. Bodies and HTML are stored in full. */
export function slimMailMessageForStorage(m: MailMessage): MailMessage {
  return {
    ...m,
    preview: m.preview.slice(0, 200),
  };
}

type GmailHeader = { name: string; value: string };

type GmailPart = {
  mimeType?: string;
  filename?: string;
  body?: { data?: string; attachmentId?: string; size?: number };
  parts?: GmailPart[];
  headers?: GmailHeader[];
};

type GmailMessage = {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: GmailPart & { headers?: GmailHeader[] };
};

function header(headers: GmailHeader[] | undefined, name: string) {
  return headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())
    ?.value;
}

function partHeader(part: GmailPart, name: string) {
  return header(part.headers, name);
}

function decodeB64Url(data: string) {
  const padded = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64").toString("utf8");
}

type BodyAccum = {
  plain?: string;
  html?: string;
  attachments: MailGmailAttachment[];
};

function walkPart(part: GmailPart, acc: BodyAccum, msgId: string) {
  const mime = part.mimeType ?? "";

  if (mime === "text/plain" && part.body?.data && !acc.plain) {
    try {
      acc.plain = decodeB64Url(part.body.data);
    } catch {
      /* ignore */
    }
  } else if (mime === "text/html" && part.body?.data) {
    try {
      const chunk = decodeB64Url(part.body.data);
      if (!acc.html || chunk.length > acc.html.length) acc.html = chunk;
    } catch {
      /* ignore */
    }
  }

  const filename = part.filename;
  const attachmentId = part.body?.attachmentId;
  if (filename && attachmentId) {
    const disposition = (
      partHeader(part, "Content-Disposition") ?? ""
    ).toLowerCase();
    const rawCid = partHeader(part, "Content-ID");
    const contentId = rawCid?.replace(/^<|>$/g, "");
    const inline =
      disposition.includes("inline") ||
      Boolean(contentId) ||
      mime.startsWith("image/");
    acc.attachments.push({
      id: `gatt-${msgId}-${attachmentId}`,
      filename: filename || "attachment",
      mimeType: mime || "application/octet-stream",
      size: part.body?.size ?? 0,
      attachmentId,
      inline,
      contentId,
    });
  }

  if (part.parts) {
    for (const child of part.parts) walkPart(child, acc, msgId);
  }
}

function extractBodies(msg: GmailMessage) {
  const acc: BodyAccum = { attachments: [] };
  if (msg.payload) walkPart(msg.payload, acc, msg.id);
  return acc;
}

function parseFrom(fromHeader?: string) {
  if (!fromHeader) return { name: "Unknown", email: "" };
  const m = fromHeader.match(/^(.+?)\s*<([^>]+)>$/);
  if (m)
    return {
      name: m[1]!.replace(/^"|"$/g, "").trim(),
      email: parseEmailAddress(m[2]!),
    };
  if (fromHeader.includes("@"))
    return { name: fromHeader, email: parseEmailAddress(fromHeader) };
  return { name: fromHeader, email: "" };
}

function resolveMessageFolder(
  labelIds: string[] | undefined,
  listFolder?: MailFolder,
): MailFolder {
  const labels = labelIds ?? [];
  if (labels.includes("TRASH") || labels.includes("SPAM")) return "archive";
  // A message listed from Sent (including mail to myself) stays in Sent.
  // INBOX+SENT still matches the inbox tab via gmailLabelIds.
  if (listFolder === "sent") return "sent";
  if (labels.includes("SENT") && listFolder !== "inbox") return "sent";
  if (labels.includes("INBOX")) return "inbox";
  if (labels.includes("SENT")) return "sent";
  return listFolder ?? "inbox";
}

async function listMessageIds(
  accessToken: string,
  labelId: string,
  maxTotal: number,
): Promise<{ id: string; threadId: string }[]> {
  const out: { id: string; threadId: string }[] = [];
  let pageToken: string | undefined;

  while (out.length < maxTotal) {
    const pageSize = Math.min(100, maxTotal - out.length);
    const url = new URL(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages",
    );
    url.searchParams.set("maxResults", String(pageSize));
    url.searchParams.set("labelIds", labelId);
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const listRes = await gmailFetch(accessToken, url.toString());
    if (!listRes.ok) {
      throw new Error(`Gmail list ${labelId} failed: ${await listRes.text()}`);
    }
    const list = (await listRes.json()) as {
      messages?: { id: string; threadId: string }[];
      nextPageToken?: string;
    };
    out.push(...(list.messages ?? []));
    pageToken = list.nextPageToken;
    if (!pageToken || !(list.messages?.length)) break;
  }

  return out;
}

async function mapPool<T, R>(
  items: T[],
  mapper: (item: T) => Promise<R | null>,
  concurrency: number,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const i = index++;
      const value = await mapper(items[i]!);
      if (value !== null) results.push(value);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length || 1) }, () =>
      worker(),
    ),
  );
  return results;
}

function messageToMail(
  msg: GmailMessage,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  forcedFolder?: MailFolder,
): MailMessage {
  const headers = msg.payload?.headers;
  const subject = header(headers, "Subject") ?? "(No subject)";
  const from = parseFrom(header(headers, "From"));
  const to = header(headers, "To") ?? input.accountEmail;
  const receivedAt = msg.internalDate
    ? new Date(Number(msg.internalDate)).toISOString()
    : new Date().toISOString();
  const unread = msg.labelIds?.includes("UNREAD") ?? false;
  const starred = msg.labelIds?.includes("STARRED") ?? false;
  const folder = resolveMessageFolder(msg.labelIds, forcedFolder);

  const { plain, html, attachments } = extractBodies(msg);
  const bodyText =
    plain?.trim() ||
    (html ? plainTextFromHtml(html) : "") ||
    msg.snippet ||
    "";

  const downloadable = attachments.filter((a) => !a.inline);
  const fromPhotoUrl = html
    ? extractSenderPhotoFromHtml(html, from.email, from.name)
    : undefined;

  const rfcMessageId = header(headers, "Message-ID");

  return {
    id: `gmail-${msg.id}`,
    gmailId: msg.id,
    rfcMessageId,
    workspaceId: input.workspaceId,
    accountId: input.accountId,
    folder,
    gmailLabelIds: msg.labelIds,
    threadId: `gmail-thread-${msg.threadId}`,
    fromName: from.name,
    fromEmail: from.email,
    fromPhotoUrl,
    to,
    subject,
    preview: formatMailListPreview(
      msg.snippet ?? plainTextFromHtml(html ?? "") ?? bodyText,
    ).slice(0, 200),
    body: decodeMailPlainBody(bodyText),
    bodyHtml: html,
    unread,
    starred,
    hasAttachment: downloadable.length > 0,
    gmailAttachments: attachments.length ? attachments : undefined,
    receivedAt,
  };
}

async function fetchOneMessage(
  accessToken: string,
  ref: { id: string; threadId: string },
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  forcedFolder?: MailFolder,
): Promise<MailMessage | null> {
  const msgRes = await gmailFetch(
    accessToken,
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=full`,
  );
  if (!msgRes.ok) return null;
  const msg = (await msgRes.json()) as GmailMessage;
  if (msg.labelIds?.includes("DRAFT")) return null;
  return slimMailMessageForStorage(messageToMail(msg, input, forcedFolder));
}

async function fetchDraftMessage(
  accessToken: string,
  ref: { id: string },
): Promise<GmailDraftImport | null> {
  const msgRes = await gmailFetch(
    accessToken,
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=full`,
  );
  if (!msgRes.ok) return null;
  const msg = (await msgRes.json()) as GmailMessage;
  if (!msg.labelIds?.includes("DRAFT")) return null;
  const headers = msg.payload?.headers;
  const subject = header(headers, "Subject") ?? "";
  const to = header(headers, "To") ?? "";
  const { plain, html } = extractBodies(msg);
  const body =
    plain?.trim() || (html ? plainTextFromHtml(html) : "") || msg.snippet || "";
  return {
    id: `gmail-draft-${msg.id}`,
    to,
    subject,
    body,
  };
}

export type GmailSyncLimits = {
  maxInbox?: number;
  maxSent?: number;
  maxDrafts?: number;
};

export async function fetchGmailMailbox(
  accessToken: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  } & GmailSyncLimits,
): Promise<{
  messages: MailMessage[];
  drafts: GmailDraftImport[];
}> {
  const maxInbox = Math.min(input.maxInbox ?? 2500, 5000);
  const maxSent = Math.min(input.maxSent ?? 2000, 5000);
  const maxDrafts = Math.min(input.maxDrafts ?? 200, 500);

  const [inboxIds, sentIds, draftIds] = await Promise.all([
    listMessageIds(accessToken, "INBOX", maxInbox),
    listMessageIds(accessToken, "SENT", maxSent),
    listMessageIds(accessToken, "DRAFT", maxDrafts),
  ]);

  const seen = new Set<string>();
  const refs: { ref: { id: string; threadId: string }; folder?: MailFolder }[] =
    [];
  for (const ref of sentIds) {
    if (seen.has(ref.id)) continue;
    seen.add(ref.id);
    refs.push({ ref, folder: "sent" });
  }
  for (const ref of inboxIds) {
    if (seen.has(ref.id)) continue;
    seen.add(ref.id);
    refs.push({ ref, folder: "inbox" });
  }

  const messages = await mapPool(
    refs,
    ({ ref, folder }) => fetchOneMessage(accessToken, ref, input, folder),
    GMAIL_CONCURRENCY,
  );

  const drafts = await mapPool(
    draftIds.map((ref) => ({ ref })),
    ({ ref }) => fetchDraftMessage(accessToken, ref),
    GMAIL_CONCURRENCY,
  );

  return { messages, drafts };
}

export type GmailListCursors = {
  inbox?: string;
  sent?: string;
  draft?: string;
  inboxDone?: boolean;
  sentDone?: boolean;
  draftDone?: boolean;
};

async function listGmailIdPage(
  accessToken: string,
  labelId: string,
  pageToken?: string,
  pageSize = 100,
): Promise<{
  ids: { id: string; threadId: string }[];
  nextPageToken?: string;
}> {
  const url = new URL(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages",
  );
  url.searchParams.set("maxResults", String(pageSize));
  url.searchParams.set("labelIds", labelId);
  if (pageToken) url.searchParams.set("pageToken", pageToken);

  const listRes = await gmailFetch(accessToken, url.toString());
  if (!listRes.ok) {
    throw new Error(`Gmail list ${labelId} failed: ${await listRes.text()}`);
  }
  const list = (await listRes.json()) as {
    messages?: { id: string; threadId: string }[];
    nextPageToken?: string;
  };
  return {
    ids: list.messages ?? [],
    nextPageToken: list.nextPageToken,
  };
}

/** Pull next batch of message ids (paginated) for full-mailbox sync. */
export async function advanceGmailMailboxList(
  accessToken: string,
  cursors: GmailListCursors,
  pagesPerLabel = 4,
): Promise<{
  refs: { id: string; threadId: string; folder: MailFolder | "draft" }[];
  cursors: GmailListCursors;
  listComplete: boolean;
}> {
  const refs: { id: string; threadId: string; folder: MailFolder | "draft" }[] =
    [];
  const next: Record<string, string | boolean | undefined> = { ...cursors };

  const specs: {
    label: string;
    folder: MailFolder | "draft";
    doneKey: "inboxDone" | "sentDone" | "draftDone";
    cursorKey: "inbox" | "sent" | "draft";
  }[] = [
    {
      label: "INBOX",
      folder: "inbox",
      doneKey: "inboxDone",
      cursorKey: "inbox",
    },
    {
      label: "SENT",
      folder: "sent",
      doneKey: "sentDone",
      cursorKey: "sent",
    },
    {
      label: "DRAFT",
      folder: "draft",
      doneKey: "draftDone",
      cursorKey: "draft",
    },
  ];

  for (const spec of specs) {
    if (next[spec.doneKey]) continue;
    let pageToken = next[spec.cursorKey] as string | undefined;
    for (let p = 0; p < pagesPerLabel; p++) {
      const page = await listGmailIdPage(accessToken, spec.label, pageToken);
      for (const id of page.ids) {
        refs.push({ ...id, folder: spec.folder });
      }
      pageToken = page.nextPageToken;
      if (!pageToken) {
        next[spec.doneKey] = true;
        delete next[spec.cursorKey];
        break;
      }
    }
    if (!next[spec.doneKey] && pageToken) {
      next[spec.cursorKey] = pageToken;
    }
  }

  const listComplete = Boolean(
    next.inboxDone && next.sentDone && next.draftDone,
  );
  return {
    refs,
    cursors: next as GmailListCursors,
    listComplete,
  };
}

export async function fetchGmailMessagesByIds(
  accessToken: string,
  refs: { id: string; threadId: string; folder?: MailFolder }[],
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  maxMessages = 60,
): Promise<MailMessage[]> {
  const slice = refs.slice(0, maxMessages);
  return mapPool(
    slice,
    ({ id, threadId, folder }) =>
      fetchOneMessage(
        accessToken,
        { id, threadId },
        input,
        folder === "sent" ? "sent" : folder === "inbox" ? "inbox" : undefined,
      ),
    GMAIL_CONCURRENCY,
  );
}

async function listMessageIdsSafe(
  accessToken: string,
  labelId: string,
  maxTotal: number,
) {
  try {
    return await listMessageIds(accessToken, labelId, maxTotal);
  } catch {
    return [] as { id: string; threadId: string }[];
  }
}

/** Newest Sent mail, including self-sent and API-sent. Gmail returns newest first. */
export async function fetchGmailSentRecent(
  accessToken: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  maxSent = 100,
): Promise<MailMessage[]> {
  const sentIds = await listMessageIds(accessToken, "SENT", maxSent);
  const messages = await mapPool(
    sentIds,
    (ref) => fetchOneMessage(accessToken, ref, input, "sent"),
    GMAIL_CONCURRENCY,
  );
  return messages.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** Live Gmail search for the assistant. Finds mail that is not in the local cache yet. */
export async function searchGmailLive(
  accessToken: string,
  query: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  maxResults = 8,
): Promise<MailMessage[]> {
  const q = query.trim();
  if (!q) return [];
  const url =
    "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=" +
    String(Math.min(Math.max(maxResults, 1), 10)) +
    "&q=" +
    encodeURIComponent(q);
  const res = await gmailFetch(accessToken, url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text.slice(0, 240) || `Gmail search failed (${res.status})`);
  }
  const data = (await res.json()) as {
    messages?: { id: string; threadId: string }[];
  };
  const refs = data.messages ?? [];
  const messages = await mapPool(
    refs,
    (ref) => fetchOneMessage(accessToken, ref, input),
    GMAIL_CONCURRENCY,
  );
  return messages.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** Quick pull of newest inbox + sent for background refresh. */
export async function fetchGmailDelta(
  accessToken: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
  opts?: { maxInbox?: number; maxSent?: number },
): Promise<{ messages: MailMessage[]; drafts: GmailDraftImport[] }> {
  const maxInbox = opts?.maxInbox ?? 60;
  const maxSent = opts?.maxSent ?? 100;

  const [inboxIds, sentIds, draftPage] = await Promise.all([
    listMessageIdsSafe(accessToken, "INBOX", maxInbox),
    listMessageIdsSafe(accessToken, "SENT", maxSent),
    listGmailIdPage(accessToken, "DRAFT", undefined, 30).catch(() => ({
      ids: [] as { id: string; threadId: string }[],
      nextPageToken: undefined,
    })),
  ]);
  if (!inboxIds.length && !sentIds.length) {
    throw new Error("Gmail list failed");
  }

  const seen = new Set<string>();
  const refs: { ref: { id: string; threadId: string }; folder?: MailFolder }[] =
    [];
  for (const ref of sentIds) {
    if (seen.has(ref.id)) continue;
    seen.add(ref.id);
    refs.push({ ref, folder: "sent" });
  }
  for (const ref of inboxIds) {
    if (seen.has(ref.id)) continue;
    seen.add(ref.id);
    refs.push({ ref, folder: "inbox" });
  }

  const messages = await mapPool(
    refs,
    ({ ref, folder }) => fetchOneMessage(accessToken, ref, input, folder),
    GMAIL_CONCURRENCY,
  );

  const drafts = await mapPool(
    draftPage.ids.map((ref) => ({ ref })),
    ({ ref }) => fetchDraftMessage(accessToken, ref),
    GMAIL_CONCURRENCY,
  );

  return { messages, drafts };
}

/** Load every message in a Gmail thread (inbox + sent) for the conversation pane. */
export async function fetchGmailThread(
  accessToken: string,
  gmailThreadId: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
  },
): Promise<MailMessage[]> {
  const res = await gmailFetch(
    accessToken,
    `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(gmailThreadId)}?format=full`,
  );
  if (!res.ok) {
    throw new Error(`Gmail thread ${gmailThreadId} failed: ${await res.text()}`);
  }
  const data = (await res.json()) as { messages?: GmailMessage[] };
  const out: MailMessage[] = [];
  for (const msg of data.messages ?? []) {
    if (msg.labelIds?.includes("DRAFT")) continue;
    out.push(slimMailMessageForStorage(messageToMail(msg, input)));
  }
  return out.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

/** @deprecated use fetchGmailMailbox */
export async function fetchInboxMessages(
  accessToken: string,
  input: {
    workspaceId: string;
    accountId: string;
    accountEmail: string;
    maxResults?: number;
  },
): Promise<MailMessage[]> {
  const { messages } = await fetchGmailMailbox(accessToken, {
    ...input,
    maxInbox: input.maxResults ?? 600,
    maxSent: 400,
  });
  return messages.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}