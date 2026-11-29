"use client";

import {
  linkifyPlainText,
  resolveRichHtmlSource,
  rewriteGmailHtmlForDisplay,
} from "@/lib/mail-html";
import {
  decodeMailPlainBody,
  sanitizeEmailHtmlForBubble,
  splitPlainQuotes,
} from "@/lib/mail-sanitize";
import type { MailMessage } from "@/lib/mail-messages-storage";
import { cn } from "@/lib/cn";
import { useEffect, useMemo, useRef, type ReactNode } from "react";

const URL_SEGMENT =
  /(\bhttps?:\/\/[^\s<>()[\]"']+|\bwww\.[^\s<>()[\]"']+)/gi;

function LinkifiedPlain({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => {
    const nodes: ReactNode[] = [];
    let last = 0;
    for (const match of text.matchAll(URL_SEGMENT)) {
      const raw = match[0];
      const index = match.index ?? 0;
      if (index > last) nodes.push(text.slice(last, index));
      const href = raw.startsWith("http") ? raw : `https://${raw}`;
      nodes.push(
        <a
          key={`${index}-${raw}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          {raw}
        </a>,
      );
      last = index + raw.length;
    }
    if (last < text.length) nodes.push(text.slice(last));
    return nodes;
  }, [text]);

  return (
    <p className={cn("whitespace-pre-wrap break-words", className)}>{parts}</p>
  );
}

/** Renders message body inside thread bubbles (conversation pane). */
export function MailMessageBody({
  message,
  workspaceId,
  outgoing,
}: {
  message: MailMessage;
  workspaceId: string;
  outgoing?: boolean;
}) {
  const html = useMemo(() => {
    const source = resolveRichHtmlSource(message);
    if (source) {
      const rewritten = rewriteGmailHtmlForDisplay(source, message, workspaceId);
      const sanitized = sanitizeEmailHtmlForBubble(rewritten);
      if (sanitized.trim()) return sanitized;
    }
    const plain = decodeMailPlainBody(message.body);
    const quotes = splitPlainQuotes(plain);
    if (quotes) {
      const fresh = quotes.fresh ? linkifyPlainText(quotes.fresh) : "";
      const quoted = linkifyPlainText(quotes.quoted);
      const open = quotes.fresh ? "" : " open";
      return sanitizeEmailHtmlForBubble(
        `${fresh}<details class="mail-quote"${open}><summary>Show quoted text</summary><blockquote class="mail-quote-body">${quoted}</blockquote></details>`,
      );
    }
    if (plain.trim() && /<[a-z][\s\S]*>/i.test(message.body)) {
      return sanitizeEmailHtmlForBubble(linkifyPlainText(plain));
    }
    return null;
  }, [message, workspaceId]);

  const bubbleRef = useRef<HTMLDivElement>(null);
  const plainBody = useMemo(
    () => decodeMailPlainBody(message.body),
    [message.body],
  );

  useEffect(() => {
    const root = bubbleRef.current;
    if (!root || !html) return;
    const onImgError = (e: Event) => {
      const img = e.currentTarget as HTMLImageElement;
      img.alt = img.alt || "Image unavailable";
      img.classList.add("mail-bubble-img-failed");
      img.removeAttribute("src");
    };
    const imgs = root.querySelectorAll("img");
    for (const img of imgs) {
      img.addEventListener("error", onImgError);
    }
    return () => {
      for (const img of imgs) {
        img.removeEventListener("error", onImgError);
      }
    };
  }, [html]);

  if (!html) {
    return (
      <LinkifiedPlain
        text={plainBody}
        className={outgoing ? "text-white" : undefined}
      />
    );
  }

  return (
    <div
      ref={bubbleRef}
      className={cn(
        "mail-bubble-html min-w-0 max-w-full overflow-x-hidden text-[13px] leading-snug text-foreground",
        "[&_a]:font-medium [&_a]:text-accent [&_a]:underline [&_a]:underline-offset-2",
        "[&_img]:h-auto [&_img]:max-w-full [&_img]:w-auto [&_img]:rounded-md",
        "[&_img.mail-bubble-img-failed]:hidden",
        "[&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4",
        "[&_p]:my-1",
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}