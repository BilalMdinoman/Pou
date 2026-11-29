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
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-border"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-deep">
          {first.slice(0, 1)}
        </span>
      )}
      <span className="max-w-[120px] truncate text-sm font-medium text-foreground">
        {first}
      </span>
    </Link>
  );
}