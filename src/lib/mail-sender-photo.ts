import { emailDomain, rootDomain } from "@/lib/mail-address";

const TRACKING_RE =
  /pixel|track|open|beacon|1x1|spacer|blank\.|clear\.gif|analytics|doubleclick|utm_|unsubscribe|footer.*icon|googleusercontent.com\/proxy/i;

export function extractSenderPhotoFromHtml(
  html: string,
  fromEmail: string,
  fromName?: string,
): string | undefined {
  void fromName;
  const headHtml = html.slice(0, 55_000);
  const candidates: { url: string; score: number }[] = [];
  const fromDomain = rootDomain(emailDomain(fromEmail));

  for (const m of headHtml.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
    if (!src || src.startsWith("cid:") || src.startsWith("data:")) continue;
    if (!src.startsWith("http")) continue;
    if (TRACKING_RE.test(src) || TRACKING_RE.test(tag)) continue;

    let score = 8;
    if (fromDomain && src.toLowerCase().includes(fromDomain)) score += 35;
    if (/logo|brand|avatar|header|sender|wordmark|masthead/i.test(tag)) score += 40;
    if (/alt\s*=\s*["'][^"']*(logo|brand|coursera|reddit|openai|temu|substack)/i.test(tag))
      score += 30;

    const w = Number(tag.match(/\bwidth\s*=\s*["']?(\d+)/i)?.[1] ?? 0);
    const h = Number(tag.match(/\bheight\s*=\s*["']?(\d+)/i)?.[1] ?? 0);
    if (w && h && w <= 3 && h <= 3) continue;
    if (w >= 20 && w <= 400 && h >= 20 && h <= 400) score += 20;
    if (w >= 32 && h >= 32 && w <= 120 && h <= 120) score += 25;

    candidates.push({ url: src, score });
  }

  for (const m of headHtml.matchAll(/url\(\s*["']?(https?:\/\/[^)"']+)["']?\s*\)/gi)) {
    const url = m[1]!.trim();
    if (TRACKING_RE.test(url)) continue;
    let score = 6;
    if (fromDomain && url.toLowerCase().includes(fromDomain)) score += 30;
    if (/logo|brand|header/i.test(url)) score += 25;
    candidates.push({ url, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates[0] && candidates[0].score >= 24) return candidates[0].url;

  return undefined;
}