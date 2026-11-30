"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { cn } from "@/lib/cn";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import Link from "next/link";
import { useState } from "react";

export function HeaderOperator() {
  const { operator } = useWorkspace();
  const [broken, setBroken] = useState(false);
  const src = usableProfilePhoto(operator.avatarUrl);
  const first = operator.name.split(" ")[0] || operator.email || "Account";

  return (
    <Link
      href="/settings?tab=account"
      className={cn(
        "hidden items-center gap-2 rounded-md border border-transparent py-1 pl-1 pr-2",
        "hover:border-border hover:bg-accent-soft/40 sm:flex",
      )}
      title={operator.name}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src && !broken ? src : "/pou-bot-icon.jpg"}
        alt=""
        className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-border"
        onError={() => {
          if (src) setBroken(true);
        }}
      />
      <span className="max-w-[120px] truncate text-sm font-medium text-foreground">
        {first}
      </span>
    </Link>
  );
}