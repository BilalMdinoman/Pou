export const GMAIL_BUSY_NOTICE = "Gmail is busy—try again in a moment.";

export function isGmailBusyError(raw: string | undefined, status?: number) {
  if (status === 403 || status === 429) return true;
  const text = raw ?? "";
  return /RATE_LIMIT_EXCEEDED|quotaExceeded|User-rate limit|rateLimitExceeded|Too Many Requests|"code"\s*:\s*403|"code"\s*:\s*429/i.test(
    text,
  );
}

/** One short line for the mail banner. Never the Gmail JSON body. */
export function gmailUserError(raw: string | undefined, status?: number) {
  if (isGmailBusyError(raw, status) || raw === GMAIL_BUSY_NOTICE) {
    return GMAIL_BUSY_NOTICE;
  }
  const text = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!text || text.startsWith("{") || text.length > 160) {
    return "Gmail could not complete that request.";
  }
  return text;
}
