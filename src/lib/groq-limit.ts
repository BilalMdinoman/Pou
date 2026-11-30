export class GroqLimitError extends Error {
  readonly code = "rate_limit" as const;

  constructor(raw: string) {
    super(groqUsageLimitNotice(raw));
    this.name = "GroqLimitError";
  }
}

export function isGroqUsageLimit(status: number | undefined, message: string) {
  if (status === 429 || status === 403) return true;
  return /rate[\s-]?limit|RATE_LIMIT_EXCEEDED|tokens per (minute|day)|tokens-per-(minute|day)|\bTPM\b|\bTPD\b|quota|too many requests/i.test(
    message,
  );
}

/** Short cooldown copy. Never includes the raw Groq error body. */
export function groqUsageLimitNotice(raw = ""): string {
  const wait = raw.match(
    /try again in\s+([0-9]+(?:\.[0-9]+)?)\s*(seconds|second|secs|sec|s|minutes|minute|mins|min|m)\b/i,
  );
  if (wait) {
    const amount = wait[1];
    const unit = wait[2].toLowerCase().startsWith("m") ? "min" : "s";
    return `Pöü hit a usage limit. Try again in ${amount}${unit}.`;
  }
  if (/per day|daily|\btpd\b/i.test(raw)) {
    return "Pöü hit today's usage limit. Try again later.";
  }
  if (/\b403\b|forbidden/i.test(raw) && !/rate|token|quota|429/i.test(raw)) {
    return "Pöü couldn't reach the model just now. Try again in a minute.";
  }
  return "Pöü hit a usage limit. Try again in about a minute.";
}
