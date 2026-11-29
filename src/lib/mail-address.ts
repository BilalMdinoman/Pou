export function parseEmailAddress(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const bracket = trimmed.match(/<([^<>]+@[^<>]+)>/);
  if (bracket) return bracket[1]!.trim().toLowerCase();
  const email = trimmed.match(/[\w.+-]+@[\w.-]+\.\w+/);
  return (email?.[0] ?? trimmed).trim().toLowerCase();
}

export function emailDomain(rawEmail: string) {
  const email = parseEmailAddress(rawEmail);
  return email.split("@")[1]?.toLowerCase() ?? "";
}

export function rootDomain(domain: string) {
  const parts = domain.replace(/^www\./, "").split(".").filter(Boolean);
  if (parts.length <= 2) return parts.join(".");
  const compound = new Set([
    "co.uk",
    "com.au",
    "co.jp",
    "com.br",
    "co.nz",
  ]);
  const lastTwo = parts.slice(-2).join(".");
  if (compound.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}