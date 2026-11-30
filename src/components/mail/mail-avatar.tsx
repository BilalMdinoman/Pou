"use client";

import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { cn } from "@/lib/cn";
import { requestSenderPhoto } from "@/lib/mail-avatar-client";
import { parseEmailAddress } from "@/lib/mail-address";
import {
  isContactPhotoUrl,
  isUsableAvatarUrl,
  lookupSenderPhoto,
} from "@/lib/sender-photo-cache";
import { useEffect, useMemo, useState } from "react";

const LETTER_COLORS = [
  "#1a73e8",
  "#e67c73",
  "#f6bf26",
  "#33b679",
  "#8e24aa",
  "#f4511e",
  "#039be5",
  "#0b8043",
  "#d81b60",
  "#7986cb",
];

function letterFor(name: string, email?: string) {
  const source = name.replace(/^to:\s*/i, "").trim() || email || "?";
  const match = source.match(/[A-Za-z0-9]/);
  return (match?.[0] ?? source.charAt(0) ?? "?").toUpperCase();
}

function colorFor(key: string) {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return LETTER_COLORS[hash % LETTER_COLORS.length]!;
}

export function MailAvatar({
  name,
  email,
  photoUrl,
  senderPhotoUrl,
  fallbackPhotoUrl,
  className,
  size = "md",
  variant = "list",
}: {
  name: string;
  email?: string;
  photoUrl?: string;
  senderPhotoUrl?: string;
  /** Used only after the contact's own photo and resolved sender photos. */
  fallbackPhotoUrl?: string;
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
  variant?: "list" | "thread";
}) {
  const { activeWorkspace } = useWorkspace();
  const { contactsForWorkspace } = useWorkspaceData();
  const [failIndex, setFailIndex] = useState(0);
  const [remoteUrl, setRemoteUrl] = useState<string | undefined>();
  const address = parseEmailAddress(email ?? "");

  const contactPhoto = useMemo(() => {
    if (!address) return undefined;
    const hit = contactsForWorkspace.find(
      (c) => parseEmailAddress(c.email ?? "") === address,
    );
    const url = hit?.photoUrl?.trim();
    return url && isContactPhotoUrl(url) ? url : undefined;
  }, [contactsForWorkspace, address]);

  const sizeClass =
    variant === "list"
      ? "h-9 w-9"
      : size === "xs"
        ? "h-8 w-8"
        : size === "lg"
          ? "h-10 w-10"
          : "h-9 w-9";

  const letter = letterFor(name, email);
  const bg = colorFor((email || name).toLowerCase());

  useEffect(() => {
    setFailIndex(0);
    setRemoteUrl(undefined);
    if (!address || contactPhoto) return;
    let cancel = false;
    void requestSenderPhoto(activeWorkspace.id, address).then((url) => {
      if (!cancel && url) setRemoteUrl(url);
    });
    return () => {
      cancel = true;
    };
  }, [address, activeWorkspace.id, contactPhoto]);

  const cached = address ? lookupSenderPhoto(address) : undefined;

  const candidates = useMemo(() => {
    const list: string[] = [];
    const push = (u: string | undefined, allow: (url: string) => boolean) => {
      const t = u?.trim();
      if (t && allow(t) && !list.includes(t)) list.push(t);
    };
    push(contactPhoto, isContactPhotoUrl);
    push(remoteUrl, isContactPhotoUrl);
    push(cached, isContactPhotoUrl);
    push(photoUrl, isUsableAvatarUrl);
    push(senderPhotoUrl, isUsableAvatarUrl);
    push(fallbackPhotoUrl, isContactPhotoUrl);
    return list;
  }, [contactPhoto, remoteUrl, cached, photoUrl, senderPhotoUrl, fallbackPhotoUrl]);

  const src = failIndex < candidates.length ? candidates[failIndex] : undefined;
  const isLogo = Boolean(src && /s2\/favicons|logo|brand/i.test(src));

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        key={src}
        src={src}
        alt=""
        className={cn(
          "shrink-0 rounded-full bg-white ring-1 ring-black/10",
          isLogo ? "object-contain p-[3px]" : "object-cover",
          sizeClass,
          className,
        )}
        onError={() => setFailIndex((n) => n + 1)}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
      />
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-black/10",
        sizeClass,
        variant === "list" ? "text-[14px]" : "text-[13px]",
        className,
      )}
      style={{ backgroundColor: bg }}
      aria-hidden
    >
      {letter}
    </div>
  );
}
