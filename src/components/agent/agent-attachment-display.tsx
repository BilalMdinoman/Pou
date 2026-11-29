"use client";

import type { AgentAttachment } from "@/lib/agent-attachments";
import { formatFileSize } from "@/lib/agent-attachments";
import {
  openAgentAttachment,
  saveAgentAttachment,
} from "@/lib/agent-attachment-actions";
import { cn } from "@/lib/cn";
import { Download, ExternalLink, FileText, Mic } from "lucide-react";

export function AgentAttachmentList({
  attachments,
  isUser,
  hasText,
  compact,
}: {
  attachments: AgentAttachment[];
  isUser: boolean;
  hasText: boolean;
  /** Tighter styling for inline mail agent panel. */
  compact?: boolean;
}) {
  return (
    <div className={cn("space-y-2", hasText && "mt-2")}>
      {attachments.map((a) => (
        <AgentAttachmentItem
          key={a.id}
          attachment={a}
          isUser={isUser}
          compact={compact}
        />
      ))}
    </div>
  );
}

export function AgentAttachmentItem({
  attachment,
  isUser,
  compact,
}: {
  attachment: AgentAttachment;
  isUser: boolean;
  compact?: boolean;
}) {
  if (attachment.kind === "image") {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-xl border",
          isUser ? "border-white/20" : "border-border",
        )}
      >
        <button
          type="button"
          className="block w-full text-left"
          onClick={() => openAgentAttachment(attachment)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.dataUrl}
            alt={attachment.name}
            className={cn(
              "w-full object-cover",
              compact ? "max-h-40" : "max-h-56",
            )}
          />
        </button>
        <AttachmentActions
          attachment={attachment}
          isUser={isUser}
          compact={compact}
        />
      </div>
    );
  }

  if (attachment.kind === "audio") {
    return (
      <div
        className={cn(
          "rounded-xl border p-2",
          isUser ? "border-white/20" : "border-border",
        )}
      >
        <audio
          controls
          src={attachment.dataUrl}
          className="max-w-full"
          preload="metadata"
        />
        <AttachmentActions
          attachment={attachment}
          isUser={isUser}
          compact={compact}
          label={attachment.name}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border",
        isUser ? "border-white/25 bg-white/10" : "border-border bg-background",
      )}
    >
      <button
        type="button"
        onClick={() => openAgentAttachment(attachment)}
        className={cn(
          "flex w-full items-center gap-2 px-3 py-2 text-left",
          compact ? "text-[11px]" : "text-xs",
          isUser ? "text-white" : "text-foreground",
        )}
      >
        <FileText className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate font-medium">
          {attachment.name}
        </span>
        <span className={isUser ? "text-white/70" : "text-muted"}>
          {formatFileSize(attachment.size)}
        </span>
      </button>
      <AttachmentActions
        attachment={attachment}
        isUser={isUser}
        compact={compact}
      />
    </div>
  );
}

/** Email-thread style attachment row (incoming/outgoing bubbles). */
export function MailThreadAttachmentCard({
  attachment,
  outgoing,
}: {
  attachment: AgentAttachment;
  outgoing: boolean;
}) {
  const icon =
    attachment.kind === "audio" ? (
      <Mic className="h-3 w-3" />
    ) : (
      <FileText className="h-3 w-3" />
    );

  if (attachment.kind === "image") {
    return (
      <div className="mt-2 max-w-sm">
        <button
          type="button"
          onClick={() => openAgentAttachment(attachment)}
          className={cn(
            "block w-full overflow-hidden rounded-lg border text-left",
            outgoing ? "border-white/25" : "border-border",
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.dataUrl}
            alt={attachment.name}
            className="max-h-48 w-full object-cover"
          />
        </button>
        <div className="mt-1 flex gap-2">
          <MailAttachAction
            outgoing={outgoing}
            label="Open"
            onClick={() => openAgentAttachment(attachment)}
          />
          <MailAttachAction
            outgoing={outgoing}
            label="Save"
            onClick={() => saveAgentAttachment(attachment)}
          />
        </div>
      </div>
    );
  }

  if (attachment.kind === "audio") {
    return (
      <div
        className={cn(
          "mt-2 max-w-full rounded-lg border p-2",
          outgoing ? "border-white/25" : "border-border",
        )}
      >
        <audio
          controls
          src={attachment.dataUrl}
          className="max-w-full"
          preload="metadata"
        />
        <div className="mt-1 flex flex-wrap gap-2">
          <MailAttachAction
            outgoing={outgoing}
            label="Save"
            onClick={() => saveAgentAttachment(attachment)}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mt-2 max-w-full rounded-lg border",
        outgoing ? "border-white/25" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={() => openAgentAttachment(attachment)}
        className={cn(
          "flex w-full items-center gap-2 px-2 py-1.5 text-left",
          outgoing ? "text-white" : "text-foreground",
        )}
      >
        <div
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
            outgoing ? "bg-white/20 text-white" : "bg-accent-soft text-accent",
          )}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="truncate text-[11px] font-medium">{attachment.name}</p>
          <p className="text-[10px] opacity-70">
            {formatFileSize(attachment.size)}
          </p>
        </div>
      </button>
      <div
        className={cn(
          "flex gap-2 border-t px-2 py-1",
          outgoing ? "border-white/20" : "border-border",
        )}
      >
        <MailAttachAction
          outgoing={outgoing}
          label="Open"
          onClick={() => openAgentAttachment(attachment)}
        />
        <MailAttachAction
          outgoing={outgoing}
          label="Save"
          onClick={() => saveAgentAttachment(attachment)}
        />
      </div>
    </div>
  );
}

function MailAttachAction({
  label,
  onClick,
  outgoing,
}: {
  label: string;
  onClick: () => void;
  outgoing: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "text-[10px] font-semibold underline-offset-2 hover:underline",
        outgoing ? "text-white/90" : "text-accent",
      )}
    >
      {label}
    </button>
  );
}

function AttachmentActions({
  attachment,
  isUser,
  compact,
  label,
}: {
  attachment: AgentAttachment;
  isUser: boolean;
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2 border-t px-2 py-1",
        isUser ? "border-white/20" : "border-border",
        compact && "text-[10px]",
      )}
    >
      {label ? (
        <span
          className={cn(
            "mr-auto truncate",
            isUser ? "text-white/80" : "text-muted",
          )}
        >
          {label}
        </span>
      ) : null}
      <ActionBtn
        isUser={isUser}
        icon={<ExternalLink className="h-3 w-3" />}
        onClick={() => openAgentAttachment(attachment)}
      >
        Open
      </ActionBtn>
      <ActionBtn
        isUser={isUser}
        icon={<Download className="h-3 w-3" />}
        onClick={() => saveAgentAttachment(attachment)}
      >
        Save
      </ActionBtn>
    </div>
  );
}

function ActionBtn({
  children,
  onClick,
  isUser,
  icon,
}: {
  children: React.ReactNode;
  onClick: () => void;
  isUser: boolean;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline",
        isUser ? "text-white/90" : "text-accent",
      )}
    >
      {icon}
      {children}
    </button>
  );
}