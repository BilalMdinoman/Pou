"use client";

import type { AgentAttachment } from "@/lib/agent-attachments";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { MailReplyComposer } from "@/components/mail/mail-reply-composer";
import {
  MailThreadAgentPanel,
  MailThreadAgentWidget,
} from "@/components/mail/mail-thread-agent-panel";
import { MailThreadMenu } from "@/components/mail/mail-thread-menu";
import { cn } from "@/lib/cn";
import { formatMessageTime } from "@/lib/mail-format";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import {
  archiveThread,
  markThreadUnread,
  threadIsArchived,
  toggleThreadStarred,
  unarchiveThread,
  type MailMessage,
} from "@/lib/mail-messages-storage";
import { MailThreadAttachmentCard } from "@/components/agent/agent-attachment-display";
import { MailGmailAttachmentList } from "@/components/mail/mail-gmail-attachments";
import { MailMessageBody } from "@/components/mail/mail-message-body";
import { resolveMessageAttachments } from "@/lib/mail-demo-attachments";
import { parseToField } from "@/lib/mail-list-identity";
import { resolveReplyRecipient } from "@/lib/mail-recipient";
import { moveMailThreads, syncThreadReadState } from "@/lib/mail-modify-client";
import { sendMailViaGmail } from "@/lib/mail-send-client";
import { runMailDeltaSync } from "@/lib/mail-sync-client";
import { Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export function MailConversationPane({
  head,
  thread,
  executiveFrom,
  accountId,
  workspaceId,
  onThreadSent,
}: {
  head: MailMessage;
  thread: MailMessage[];
  executiveFrom: {
    name: string;
    email: string;
    photoUrl?: string;
  };
  accountId: string;
  workspaceId: string;
  onThreadSent: () => void;
}) {
  const { addTask } = useWorkspaceData();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [agentAutoPrompt, setAgentAutoPrompt] = useState<string | null>(null);
  const [threadNotice, setThreadNotice] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isArchived = threadIsArchived(head.threadId, workspaceId);

  const counterpart = useMemo(() => {
    if (head.folder === "sent") {
      const to = parseToField(head.to);
      return { name: to.name, email: to.email };
    }
    return resolveReplyRecipient(thread, executiveFrom.email);
  }, [thread, head.folder, head.to, executiveFrom.email]);

  const replyTarget = useMemo(() => {
    const others = thread.filter(
      (m) => m.gmailId && m.fromEmail !== executiveFrom.email,
    );
    return others[others.length - 1] ?? head;
  }, [thread, head, executiveFrom.email]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread.length]);

  useEffect(() => {
    setAgentOpen(false);
    setAgentAutoPrompt(null);
    setDraft("");
    setThreadNotice(null);
  }, [head.threadId]);

  async function send(body: string, attachments: AgentAttachment[] = []) {
    const trimmed = body.trim();
    if ((!trimmed && !attachments.length) || sending) return;
    if (attachments.length) {
      setThreadNotice("Attachments in replies will be supported soon.");
      return;
    }
    setSending(true);
    const subject = head.subject.toLowerCase().startsWith("re:")
      ? head.subject
      : `Re: ${head.subject}`;

    const to = counterpart.email;
    if (!to || !to.includes("@")) {
      setSending(false);
      setThreadNotice("Cannot send — this thread has no recipient email.");
      window.setTimeout(() => setThreadNotice(null), 6000);
      return;
    }

    const result = await sendMailViaGmail({
      workspaceId,
      to,
      subject,
      body: trimmed,
      threadId: head.threadId,
      replyToGmailId: replyTarget.gmailId,
      replyToRfcMessageId: replyTarget.rfcMessageId,
    });

    setSending(false);
    if (!result.ok) {
      setThreadNotice(`Send failed: ${result.error}`);
      window.setTimeout(() => setThreadNotice(null), 8000);
      return;
    }

    setDraft("");
    setThreadNotice("Sent — confirmed in your Gmail Sent folder.");
    window.setTimeout(() => setThreadNotice(null), 5000);
    void runMailDeltaSync(workspaceId, accountId).then(() => onThreadSent());
  }

  function insertFromAgent(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setDraft(clean);
    setAgentOpen(false);
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[var(--pou-bg)]">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
                <MailAvatar
                  name={counterpart.name}
                  email={counterpart.email}
                  size="sm"
                  variant="thread"
                />
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-foreground">
              {counterpart.name}
            </p>
            <p className="truncate text-xs text-muted">{counterpart.email}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              void moveMailThreads(workspaceId, [head.threadId], "trash").then((result) => {
                if (!result.ok) {
                  setThreadNotice(result.error);
                  window.setTimeout(() => setThreadNotice(null), 6000);
                  return;
                }
                onThreadSent();
              });
            }}
            className="rounded-md p-1.5 text-muted hover:bg-accent-soft/50 hover:text-rose-600"
            aria-label="Delete"
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              toggleThreadStarred(head.threadId, workspaceId);
              onThreadSent();
            }}
            className={cn(
              "rounded-md p-1.5 text-muted hover:bg-accent-soft/50",
              head.starred && "text-amber-500",
            )}
            aria-label={head.starred ? "Unstar" : "Star"}
          >
            <Star className={cn("h-4 w-4", head.starred && "fill-current")} />
          </button>
          <MailThreadMenu
            fromEmail={counterpart.email}
            fromName={counterpart.name}
            subject={head.subject}
            isArchived={isArchived}
            onMarkUnread={() => {
              markThreadUnread(head.threadId, workspaceId);
              void syncThreadReadState(workspaceId, head.threadId, false);
              onThreadSent();
            }}
            onToggleArchive={() => {
              if (isArchived) {
                unarchiveThread(head.threadId, workspaceId);
              } else {
                archiveThread(head.threadId, workspaceId);
              }
              onThreadSent();
            }}
            onCreateTask={() => {
              const latest = thread[thread.length - 1];
              addTask({
                title: `Follow up: ${head.subject}`,
                description: [
                  `From: ${counterpart.name} <${counterpart.email}>`,
                  `Subject: ${head.subject}`,
                  "",
                  latest?.body?.slice(0, 500) ?? head.preview,
                ].join("\n"),
                priority: "medium",
                status: "pending",
              });
              setThreadNotice("Task added to your workspace list.");
              window.setTimeout(() => setThreadNotice(null), 4000);
            }}
            onAskAgent={() => {
              setAgentOpen(true);
              setAgentAutoPrompt(
                `Help me with this email from ${counterpart.name} about "${head.subject}". Summarize what they want and suggest a short reply.`,
              );
            }}
          />
        </div>
      </header>

      <p className="shrink-0 border-b border-border bg-surface px-4 py-1.5 text-xs text-muted">
        <span className="font-medium text-foreground">{head.subject}</span>
        <ThreadLabels messages={thread} />
        {threadNotice ? (
          <span className="ml-2 text-[var(--pou-success)]">{threadNotice}</span>
        ) : null}
      </p>

      <div ref={scrollRef} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-2">
        <div className="mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-2">
          {thread.map((m) => {
            const outgoing =
              m.fromEmail.toLowerCase() === executiveFrom.email.toLowerCase();
            const rich =
              Boolean(m.bodyHtml?.trim()) ||
              /^\s*>/m.test(m.body) ||
              m.body.includes(">>>");
            return (
              <div
                key={m.id}
                className={cn(
                  "flex w-full min-w-0 gap-1.5",
                  outgoing ? "flex-row-reverse" : "flex-row",
                )}
              >
                <MailAvatar
                  name={m.fromName}
                  email={m.fromEmail}
                  size="xs"
                  variant="thread"
                  className="mt-0.5 shrink-0"
                />
                <div
                  className={cn(
                    "flex min-w-0 max-w-full flex-col",
                    outgoing ? "items-end" : "items-start",
                  )}
                >
                  <p
                    className={cn(
                      "mb-0.5 text-[10px] text-muted",
                      outgoing && "text-right",
                    )}
                  >
                    {m.fromName} · {formatMessageTime(m.receivedAt)}
                  </p>
                  <div
                    className={cn(
                      "w-full min-w-0 max-w-full overflow-hidden rounded-xl px-2.5 py-1.5 text-[13px] leading-snug",
                      rich
                        ? "border border-border bg-surface text-foreground"
                        : outgoing
                          ? "rounded-br-sm bg-accent text-white"
                          : "rounded-bl-sm border border-border bg-surface text-foreground",
                    )}
                  >
                    <MailMessageBody
                      message={m}
                      workspaceId={workspaceId}
                      outgoing={outgoing}
                    />
                    <MailGmailAttachmentList
                      message={m}
                      workspaceId={workspaceId}
                      outgoing={outgoing}
                    />
                    {resolveMessageAttachments(m).map((att) => (
                      <MailThreadAttachmentCard
                        key={att.id}
                        attachment={att}
                        outgoing={outgoing}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-surface px-3 py-2">
        <div className="mx-auto max-w-2xl space-y-2">
          {agentOpen ? (
            <MailThreadAgentPanel
              key={head.threadId}
              head={head}
              thread={thread}
              counterpart={counterpart}
              executiveFrom={executiveFrom}
              onClose={() => setAgentOpen(false)}
              onInsertReply={insertFromAgent}
              onSendReply={(text) => {
                send(text);
                setAgentOpen(false);
              }}
              autoPrompt={agentAutoPrompt}
              onAutoPromptHandled={() => setAgentAutoPrompt(null)}
            />
          ) : null}

          <MailReplyComposer
            value={draft}
            onChange={setDraft}
            disabled={sending}
            onSend={send}
            agentToggle={
              <MailThreadAgentWidget
                open={agentOpen}
                onOpenChange={setAgentOpen}
              />
            }
          />
        </div>
      </div>
    </div>
  );
}

const HIDDEN_LABELS = new Set([
  "INBOX",
  "SENT",
  "DRAFT",
  "UNREAD",
  "STARRED",
  "IMPORTANT",
  "TRASH",
  "SPAM",
  "CHAT",
]);

function ThreadLabels({ messages }: { messages: MailMessage[] }) {
  const labels = [
    ...new Set(
      messages.flatMap((message) => message.gmailLabelIds ?? []).filter((label) => {
        if (HIDDEN_LABELS.has(label) || label.startsWith("CATEGORY_")) return false;
        return true;
      }),
    ),
  ];
  if (!labels.length) return null;
  return (
    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
      {labels.map((label) => (
        <span
          key={label}
          className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent-deep"
        >
          {label}
        </span>
      ))}
    </span>
  );
}