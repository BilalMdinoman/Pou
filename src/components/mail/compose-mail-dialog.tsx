"use client";

import { MailComposeFields } from "@/components/mail/mail-compose-form";
import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { deleteMailDraft, upsertMailDraft } from "@/lib/mail-drafts-storage";
import { runMailDeltaSync } from "@/lib/mail-sync-client";
import { parseEmailAddress } from "@/lib/mail-address";
import { sendMailViaGmail } from "@/lib/mail-send-client";
import { cn } from "@/lib/cn";
import { PenLine } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

export function ComposeMailDialog({
  open,
  onClose,
  onDraftSaved,
  defaultTo,
  defaultSubject,
}: {
  open: boolean;
  onClose: () => void;
  onDraftSaved?: () => void;
  defaultTo?: string;
  defaultSubject?: string;
}) {
  const { activeWorkspace } = useWorkspace();
  const { primaryAccount } = useEmailAccounts();
  const [notice, setNotice] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const draftIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      draftIdRef.current = null;
      setTo("");
      setSubject("");
      setBody("");
      setNotice(null);
      return;
    }
    if (defaultTo?.trim()) setTo(defaultTo.trim());
    if (defaultSubject?.trim()) setSubject(defaultSubject.trim());
  }, [open, defaultTo, defaultSubject]);

  const persistDraft = useCallback(() => {
    const hasContent =
      to.trim().length > 0 || subject.trim().length > 0 || body.trim().length > 0;
    if (!hasContent) return;
    const saved = upsertMailDraft({
      id: draftIdRef.current ?? undefined,
      workspaceId: activeWorkspace.id,
      to: to.trim(),
      subject: subject.trim(),
      body: body.trim(),
    });
    draftIdRef.current = saved.id;
    onDraftSaved?.();
  }, [activeWorkspace.id, body, onDraftSaved, subject, to]);

  function close() {
    persistDraft();
    onClose();
  }

  async function sendDemo(override?: { subject?: string; body?: string }) {
    const subj = (override?.subject ?? subject).trim();
    const msg = (override?.body ?? body).trim();
    if (!primaryAccount) {
      setNotice("Connect Gmail in Settings first.");
      return;
    }
    if (!to.trim()) {
      setNotice("Add a recipient before sending.");
      return;
    }
    if (!msg) {
      setNotice("Add a message before sending.");
      return;
    }
    if (override?.subject) setSubject(override.subject);
    if (override?.body) setBody(override.body);

    const recipient = parseEmailAddress(to);
    if (!recipient.includes("@")) {
      setNotice("Enter a valid recipient email.");
      return;
    }

    const result = await sendMailViaGmail({
      workspaceId: activeWorkspace.id,
      to: recipient,
      subject: subj || "(No subject)",
      body: msg,
    });
    if (!result.ok) {
      setNotice(result.error);
      return;
    }

    void runMailDeltaSync(activeWorkspace.id, primaryAccount.id);
    if (draftIdRef.current) {
      deleteMailDraft(draftIdRef.current);
    }
    draftIdRef.current = null;
    setNotice("Message sent via Gmail.");
    onDraftSaved?.();
    onClose();
  }

  const fromLabel = primaryAccount
    ? `${primaryAccount.displayName} <${primaryAccount.emailAddress}>`
    : "Connect a Gmail account in Settings";

  return (
    <Modal
      open={open}
      onClose={close}
      title="Compose"
      bareContent
      className="max-w-2xl overflow-hidden rounded-2xl"
    >
      <div className="bg-surface">
        <header className="border-b border-border bg-gradient-to-br from-accent-soft/60 to-surface px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
              <PenLine className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-foreground">New message</h2>
              <p className="text-xs text-muted">
                Close anytime — unsent mail saves to Drafts · Pöü can draft for you
              </p>
            </div>
          </div>
        </header>

        <div className="max-h-[min(75vh,36rem)] overflow-y-auto px-5 py-4">
          <MailComposeFields
            idPrefix="compose"
            to={to}
            onToChange={setTo}
            subject={subject}
            onSubjectChange={setSubject}
            body={body}
            onBodyChange={setBody}
            fromLabel={fromLabel}
            disabled={!primaryAccount}
            onSendDemo={(draft) => sendDemo(draft)}
            sendDisabled={!primaryAccount}
            footer={
              notice ? (
                <p
                  className={cn(
                    "text-sm",
                    notice.includes("Connect") || notice.includes("Add")
                      ? "text-[var(--pou-error)]"
                      : "text-[var(--pou-success)]",
                  )}
                >
                  {notice}
                </p>
              ) : null
            }
          />
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-border bg-accent-soft/15 px-5 py-4">
          <Button type="button" variant="secondary" onClick={close}>
            Close
          </Button>
          <Button
            type="button"
            disabled={!primaryAccount}
            onClick={() => sendDemo()}
          >
            Send
          </Button>
        </footer>
      </div>
    </Modal>
  );
}