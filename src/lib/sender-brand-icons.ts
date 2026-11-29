import { emailDomain, rootDomain } from "@/lib/mail-address";

/** High-signal favicons — Google CDN tracks what Gmail shows for many brands. */
function googleFavicon(domain: string, size = 128) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
}

const DOMAIN_ALIASES: Record<string, string> = {
  "redditmail.com": "reddit.com",
  "mail.openai.com": "openai.com",
  "email.openai.com": "openai.com",
  "tldrnewsletter.com": "tldrnewsletter.com",
  "substack.com": "substack.com",
  "googlemail.com": "gmail.com",
  "google.com": "google.com",
  "accounts.google.com": "google.com",
};

const FREEMAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "google.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

export function brandLogoForSender(fromEmail: string, fromName?: string): string | undefined {
  const domain = rootDomain(emailDomain(fromEmail));
  if (!domain || FREEMAIL.has(domain)) return undefined;

  const mapped = DOMAIN_ALIASES[domain] ?? domain;
  if (FREEMAIL.has(mapped) || mapped === "google.com") return undefined;
  const name = (fromName ?? "").toLowerCase();

  if (/openai|chatgpt|gpt/i.test(name) || mapped === "openai.com") {
    return googleFavicon("openai.com");
  }
  if (/reddit/i.test(name) || mapped === "reddit.com") {
    return googleFavicon("reddit.com");
  }
  if (/dinoman|dino\s*man/i.test(name) || /dinoman/i.test(domain)) {
    return googleFavicon("dinoman.io");
  }
  if (domain.endsWith(".substack.com") || /substack/i.test(name)) {
    const pub = domain.replace(/\.substack\.com$/, "");
    if (pub && pub !== "substack") return googleFavicon(`${pub}.substack.com`);
    return googleFavicon("substack.com");
  }

  return googleFavicon(mapped);
}