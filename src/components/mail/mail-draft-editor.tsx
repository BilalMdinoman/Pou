"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { MailComposeFields } from "@/components/mail/mail-compose-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { MailDraft } from "@/lib/mail-drafts-storage";
import {
  deleteMailDraft,
  upsertMailDraft,
} from "@/lib/mail-drafts-storage";
import { runMailDeltaSync } from "@/lib/mail-sync-client";
import { sendMailViaGmail } from "@/lib/mail-send-client";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function MailDraftEditor({
  draft,
  onSaved,
  onDeleted,
  onSent,
  className,
}: {
  draft: MailDraft | null;
  onSaved: (d: MailDraft) => void;
  onDeleted: () => void;
  onSent?: () => void;
  className?: string;
}) {
  const { activeWorkspace } = useWorkspace();
  const { primaryAccount } = useEmailAccounts();
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, [draft?.id]);

  useEffect(() => {
    if (!draft) {
      setTo("");
      setSubject("");
      setBody("");
      setNotice(null);
      return;
    }
    setTo(draft.to);
    setSubject(draft.subject);
    setBody(draft.body);
    setNotice(null);
  }, [draft?.id, draft]);

  useEffect(() => {
    if (!draft) return;
    const hasContent =
      to.trim().length > 0 || subject.trim().length > 0 || body.trim().length > 0;
    if (!hasContent) return;
    const t = window.setTimeout(() => {
      if (!alive.current) return;
      const saved = upsertMailDraft({
        id: draft.id,
        workspaceId: draft.workspaceId ?? activeWorkspace.id,
        to: to.trim(),
        subject: subject.trim(),
        body: body.trim(),
      });
      onSaved(saved);
    }, 700);
    return () => window.clearTimeout(t);
  }, [to, subject, body, draft, activeWorkspace.id, onSaved]);

  if (!draft) {
    return (
      <div
        className={cn(
          "flex flex-1 flex-col items-center justify-center bg-[var(--pou-bg)] px-8 text-center",
          className,
        )}
      >
        <p className="text-sm font-medium text-foreground">Select a draft</p>
        <p className="mt-1 max-w-sm text-sm text-muted">
          Choose a draft on the left to continue writing, or tap Compose to start a
          new message. Unsent work is saved on this device — like Gmail drafts.
        </p>
      </div>
    );
  }

  const draftId = draft.id;

  async function sendDemo(override?: { subject?: string; body: string }) {
    const subj = (override?.subject ?? subject).trim();
    const msg = (override?.body ?? body).trim();
    if (!primaryAccount || !to.trim()) {
      setNotice("Add a recipient before sending.");
      return;
    }
    if (!msg) {
      setNotice("Add a message before sending.");
      return;
    }
    const result = await sendMailViaGmail({
      workspaceId: activeWorkspace.id,
      to: to.trim(),
      subject: subj || "(No subject)",
      body: msg,
    });
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    void runMailDeltaSync(activeWorkspace.id, primaryAccount.id);
    deleteMailDraft(draftId);
    if (draftId.startsWith("gmail-draft-")) {
      void fetch("/api/mail/drafts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceId: activeWorkspace.id,
          messageId: draftId.slice("gmail-draft-".length),
        }),
      });
    }
    onDeleted();
    onSent?.();
    setNotice("Sent via Gmail.");
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-[var(--pou-bg)]", className)}>
      <header className="shrink-0 border-b border-border bg-surface px-4 py-3">
        <h2 className="text-base font-semibold text-foreground">Draft</h2>
        <p className="text-[11px] text-muted">
          Autosaves as you type · Send when ready
        </p>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-4">
        <div className="mx-auto w-full max-w-2xl">
          <MailComposeFields
            idPrefix="draft"
            to={to}
            onToChange={setTo}
            subject={subject}
            onSubjectChange={setSubject}
            body={body}
            onBodyChange={setBody}
            fromLabel={
              primaryAccount
                ? `${primaryAccount.displayName} <${primaryAccount.emailAddress}>`
                : "Connect Gmail in Settings"
            }
            onSendDemo={(d) => sendDemo(d)}
            sendDisabled={!primaryAccount}
            footer={
              <>
                {notice ? (
                  <p className="text-sm text-[var(--pou-error)]">{notice}</p>
                ) : null}
                <div className="flex flex-wrap justify-end gap-2 pb-4 pt-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-1"
                    onClick={() => {
                      alive.current = false;
                      const id = draft.id;
                      deleteMailDraft(id);
                      if (id.startsWith("gmail-draft-")) {
                        void fetch("/api/mail/drafts", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            workspaceId: activeWorkspace.id,
                            messageId: id.slice("gmail-draft-".length),
                          }),
                        });
                      }
                      onDeleted();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Discard
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={!primaryAccount}
                    onClick={() => sendDemo()}
                  >
                    Send
                  </Button>
                </div>
              </>
            }
          />
        </div>
      </div>
    </div>
  );
}