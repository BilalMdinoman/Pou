"use client";

import { formatFileSize } from "@/lib/agent-attachments";
import { cn } from "@/lib/cn";
import { gmailAttachmentUrl } from "@/lib/mail-html";
import type { MailGmailAttachment } from "@/lib/mail-gmail-types";
import type { MailMessage } from "@/lib/mail-messages-storage";
import { Download, FileText } from "lucide-react";

export function MailGmailAttachmentList({
  message,
  workspaceId,
  outgoing,
}: {
  message: MailMessage;
  workspaceId: string;
  outgoing?: boolean;
}) {
  const files =
    message.gmailAttachments?.filter((a) => !a.inline && a.filename) ?? [];
  if (!files.length) return null;

  return (
    <div className="mt-2 space-y-1.5">
      {files.map((att) => (
        <GmailAttachmentRow
          key={att.id}
          attachment={att}
          message={message}
          workspaceId={workspaceId}
          outgoing={outgoing}
        />
      ))}
    </div>
  );
}

function GmailAttachmentRow({
  attachment,
  message,
  workspaceId,
  outgoing,
}: {
  attachment: MailGmailAttachment;
  message: MailMessage;
  workspaceId: string;
  outgoing?: boolean;
}) {
  const gmailId = message.gmailId;
  if (!gmailId) return null;
  const href = gmailAttachmentUrl(
    workspaceId,
    gmailId,
    attachment.attachmentId,
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      download={attachment.filename}
      className={cn(
        "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition hover:bg-accent-soft/40",
        outgoing
          ? "border-white/25 text-white"
          : "border-border text-foreground",
      )}
    >
      <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
      <span className="min-w-0 flex-1 truncate font-medium">
        {attachment.filename}
      </span>
      <span className="shrink-0 opacity-70">
        {formatFileSize(attachment.size)}
      </span>
      <Download className="h-3 w-3 shrink-0 opacity-70" />
    </a>
  );
}