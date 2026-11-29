"use client";

import { cn } from "@/lib/cn";
import {
  Archive,
  Bot,
  CheckSquare,
  Copy,
  Inbox,
  Mail,
  MoreHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function MailThreadMenu({
  fromEmail,
  fromName,
  subject,
  isArchived,
  onMarkUnread,
  onToggleArchive,
  onCreateTask,
  onAskAgent,
}: {
  fromEmail: string;
  fromName: string;
  subject: string;
  isArchived: boolean;
  onMarkUnread: () => void;
  onToggleArchive: () => void;
  onCreateTask: () => void;
  onAskAgent: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  async function copyEmail() {
    await navigator.clipboard.writeText(fromEmail);
    setOpen(false);
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "rounded-md p-1.5 text-muted hover:bg-accent-soft/50",
          open && "bg-accent-soft/40",
        )}
        aria-expanded={open}
        aria-label="Thread actions"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open ? (
        <ThreadActionsDropdown
          onMarkUnread={() => {
            onMarkUnread();
            setOpen(false);
          }}
          onToggleArchive={() => {
            onToggleArchive();
            setOpen(false);
          }}
          onCopy={() => void copyEmail()}
          onCreateTask={() => {
            onCreateTask();
            setOpen(false);
          }}
          onAskAgent={() => {
            onAskAgent();
            setOpen(false);
          }}
          isArchived={isArchived}
        />
      ) : null}
    </div>
  );
}

function ThreadActionsDropdown({
  onMarkUnread,
  onToggleArchive,
  onCopy,
  onCreateTask,
  onAskAgent,
  isArchived,
}: {
  onMarkUnread: () => void;
  onToggleArchive: () => void;
  onCopy: () => void;
  onCreateTask: () => void;
  onAskAgent: () => void;
  isArchived: boolean;
}) {
  return (
    <div className="absolute right-0 top-full z-50 mt-1 w-52 rounded-lg border border-border bg-surface py-1 shadow-lg">
      {!isArchived ? (
        <MenuItem icon={<Mail className="h-3.5 w-3.5" />} onClick={onMarkUnread}>
          Mark as unread
        </MenuItem>
      ) : null}
      <MenuItem
        icon={
          isArchived ? (
            <Inbox className="h-3.5 w-3.5" />
          ) : (
            <Archive className="h-3.5 w-3.5" />
          )
        }
        onClick={onToggleArchive}
      >
        {isArchived ? "Move to inbox" : "Move to archive"}
      </MenuItem>
      <MenuItem icon={<CheckSquare className="h-3.5 w-3.5" />} onClick={onCreateTask}>
        Create task
      </MenuItem>
      <MenuItem icon={<Bot className="h-3.5 w-3.5" />} onClick={onAskAgent}>
        Ask Pöü about this
      </MenuItem>
      <MenuItem icon={<Copy className="h-3.5 w-3.5" />} onClick={onCopy}>
        Copy sender email
      </MenuItem>
    </div>
  );
}

function MenuItem({
  icon,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-foreground hover:bg-accent-soft/50"
    >
      {icon}
      {children}
    </button>
  );
}