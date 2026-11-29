import type { MailMessage } from "@/lib/mail-messages-storage";
import { decodeMailPlainBody } from "@/lib/mail-sanitize";

const URL_RE =
  /(\bhttps?:\/\/[^\s<>()[\]"']+|\bwww\.[^\s<>()[\]"']+)/gi;

function stripTrailingPunctuation(url: string) {
  return url.replace(/[.,;:!?)]+$/g, "");
}

export function linkifyPlainText(text: string): string {
  const parts: string[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_RE)) {
    const raw = match[0];
    const index = match.index ?? 0;
    if (index > last) parts.push(escapeHtml(text.slice(last, index)));
    const cleaned = stripTrailingPunctuation(raw);
    const href = cleaned.startsWith("http") ? cleaned : `https://${cleaned}`;
    parts.push(
      `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(cleaned)}</a>`,
    );
    last = index + raw.length;
  }
  if (last < text.length) parts.push(escapeHtml(text.slice(last)));
  return parts.join("").replace(/\n/g, "<br />");
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function looksLikeHtml(s: string) {
  const t = s.trim();
  if (!t) return false;
  if (t.startsWith("<!DOCTYPE") || t.startsWith("<html")) return true;
  return /<(?:table|div|p|span|br|img|a|td|tr|body|head)\b/i.test(t);
}

export function plainTextFromHtml(html: string) {
  const stripped = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return decodeMailPlainBody(stripped);
}

export function resolveRichHtmlSource(message: {
  bodyHtml?: string;
  body: string;
}): string {
  const stored = message.bodyHtml?.trim();
  if (stored) return stored;
  const body = message.body?.trim() ?? "";
  if (looksLikeHtml(body)) return body;
  return "";
}

export function rewriteGmailHtmlForDisplay(
  html: string,
  message: MailMessage,
  workspaceId: string,
) {
  let out = html;
  for (const att of message.gmailAttachments ?? []) {
    if (!att.contentId) continue;
    const url = gmailAttachmentUrl(
      workspaceId,
      message.gmailId ?? "",
      att.attachmentId,
      { mimeType: att.mimeType, filename: att.filename },
    );
    const cid = att.contentId.replace(/^<|>$/g, "");
    out = out.replaceAll(`cid:${cid}`, url);
    out = out.replaceAll(`CID:${cid}`, url);
  }
  out = out.replace(
    /\bsrc=(["'])(https?:\/\/[^"']+)\1/gi,
    'src=$1$2$1',
  );
  return out;
}

export function gmailAttachmentUrl(
  workspaceId: string,
  gmailId: string,
  attachmentId: string,
  extra?: { mimeType?: string; filename?: string },
) {
  const q = new URLSearchParams({
    workspaceId,
    messageId: gmailId,
    attachmentId,
  });
  if (extra?.mimeType) q.set("mimeType", extra.mimeType);
  if (extra?.filename) q.set("filename", extra.filename);
  return `/api/mail/attachment?${q.toString()}`;
}

export function wrapEmailHtmlDocument(innerHtml: string) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<base target="_blank" />
<style>
  body {
    margin: 0;
    padding: 0;
    font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    font-size: 14px;
    line-height: 1.5;
    color: #1a1a1a;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }
  img { max-width: 100%; height: auto; }
  a { color: #2563eb; text-decoration: underline; }
  table { max-width: 100%; }
</style>
</head>
<body>${innerHtml}</body>
</html>`;
}

export function buildMessageSrcDoc(message: MailMessage, workspaceId: string) {
  if (message.bodyHtml?.trim()) {
    const body = rewriteGmailHtmlForDisplay(
      message.bodyHtml,
      message,
      workspaceId,
    );
    return wrapEmailHtmlDocument(body);
  }
  const raw = message.body.trim();
  if (looksLikeHtml(raw)) {
    const body = rewriteGmailHtmlForDisplay(raw, message, workspaceId);
    return wrapEmailHtmlDocument(body);
  }
  return wrapEmailHtmlDocument(
    `<div class="plain">${linkifyPlainText(raw)}</div>`,
  );
}