"use client";

import { MailComposeAgentPanel } from "@/components/mail/mail-compose-agent-panel";
import { MailRecipientField } from "@/components/mail/mail-recipient-field";
import { MailSmartTextField } from "@/components/mail/mail-smart-text-field";
import { MailThreadAgentWidget } from "@/components/mail/mail-thread-agent-panel";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Label } from "@/components/ui/label";
import {
  suggestBodyLine,
  suggestSubjectLine,
  type ComposeSuggestContext,
} from "@/lib/mail-compose-suggestions";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { useMemo, useState, type ReactNode } from "react";

export function MailComposeFields({
  to,
  onToChange,
  subject,
  onSubjectChange,
  body,
  onBodyChange,
  fromLabel,
  disabled,
  footer,
  idPrefix = "mail",
  onSendDemo,
  sendDisabled,
}: {
  to: string;
  onToChange: (v: string) => void;
  subject: string;
  onSubjectChange: (v: string) => void;
  body: string;
  onBodyChange: (v: string) => void;
  fromLabel: string;
  disabled?: boolean;
  footer?: ReactNode;
  idPrefix?: string;
  onSendDemo?: (draft?: { subject?: string; body: string }) => void;
  sendDisabled?: boolean;
}) {
  const { activeWorkspace } = useWorkspace();
  const { contactsForWorkspace } = useWorkspaceData();
  const [agentOpen, setAgentOpen] = useState(false);

  const recipient = contactsForWorkspace.find(
    (c) => c.email?.toLowerCase() === to.trim().toLowerCase(),
  );

  const suggestCtx: ComposeSuggestContext = useMemo(
    () => ({
      to,
      recipientName: recipient?.fullName,
      executiveName: activeWorkspace.displayName,
    }),
    [to, recipient?.fullName, activeWorkspace.displayName],
  );

  const subjectSuggestion = suggestSubjectLine(subject, suggestCtx);
  const bodySuggestion = suggestBodyLine(body, suggestCtx);

  const executiveFrom = useMemo(() => {
    const photoUrl = usableProfilePhoto(activeWorkspace.avatarUrl);
    return {
      name: activeWorkspace.displayName,
      email: activeWorkspace.workEmail ?? "exec@workspace.local",
      photoUrl,
    };
  }, [activeWorkspace]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-dashed border-border bg-background/80 px-3 py-2.5 text-sm text-muted">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted">
          From
        </span>
        <p className="mt-0.5 text-foreground">{fromLabel}</p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-to`} className="text-xs text-muted">
          To
        </Label>
        <MailRecipientField
          id={`${idPrefix}-to`}
          value={to}
          onChange={onToChange}
          disabled={disabled}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-subject`} className="text-xs text-muted">
          Subject
        </Label>
        <MailSmartTextField
          id={`${idPrefix}-subject`}
          value={subject}
          onChange={onSubjectChange}
          suggestion={subjectSuggestion}
          placeholder="What's this about?"
          disabled={disabled}
          hint="Smart subject"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor={`${idPrefix}-body`} className="text-xs text-muted">
            Message
          </Label>
          <MailThreadAgentWidget
            open={agentOpen}
            onOpenChange={setAgentOpen}
          />
        </div>
        {agentOpen ? (
          <MailComposeAgentPanel
            to={to}
            subject={subject}
            body={body}
            executiveFrom={executiveFrom}
            onClose={() => setAgentOpen(false)}
            onInsertBody={(text) => {
              onBodyChange(
                body.trim() ? `${body.trim()}\n\n${text.trim()}` : text.trim(),
              );
            }}
            onUseSubject={(line) => onSubjectChange(line)}
            onApplyDraft={(subj, b) => {
              if (subj) onSubjectChange(subj);
              onBodyChange(b);
            }}
            onSendDemo={onSendDemo}
            sendDisabled={sendDisabled}
          />
        ) : null}
        <MailSmartTextField
          id={`${idPrefix}-body`}
          value={body}
          onChange={onBodyChange}
          suggestion={bodySuggestion}
          placeholder="Write your message…"
          disabled={disabled}
          multiline
          rows={10}
          hint="Smart compose"
        />
      </div>

      {footer}
    </div>
  );
}