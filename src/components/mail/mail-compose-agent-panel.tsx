"use client";

import { AgentAttachmentList } from "@/components/agent/agent-attachment-display";
import { PouAvatar } from "@/components/agent/pou-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { AgentAttachment } from "@/lib/agent-attachments";
import {
  blobToAudioAttachment,
  fileToAttachment,
  formatFileSize,
} from "@/lib/agent-attachments";
import { openAgentAttachment } from "@/lib/agent-attachment-actions";
import { buildAgentContextFromStorage } from "@/lib/agent-context-from-storage";
import type { AgentMessage } from "@/lib/agent-chat-storage";
import { AgentRequestError, runAgentConversation } from "@/lib/agent-client";
import type { AgentToolExecutor } from "@/lib/agent-tool-executor";
import { loadEmailAccounts } from "@/lib/email-accounts-storage";
import { loadRecords } from "@/lib/records-storage";
import { saveMailDraft } from "@/lib/mail-drafts-storage";
import { sanitizeAgentReply } from "@/lib/agent-sanitize-reply";
import {
  firstComposeDraft,
  parseComposeAgentReply,
} from "@/lib/mail-agent-compose-parse";
import { FileText, Image as ImageIcon, Mic, SendHorizontal, X } from "lucide-react";
import { useCallback, useRef, useState } from "react";

const QUICK = [
  { id: "greet", label: "Greeting ideas" },
  { id: "draft", label: "Full email" },
  { id: "subj", label: "Subject ideas" },
] as const;

export function MailComposeAgentPanel({
  to,
  subject,
  body,
  executiveFrom,
  onClose,
  onInsertBody,
  onUseSubject,
  onApplyDraft,
  onSendDemo,
  sendDisabled,
}: {
  to: string;
  subject: string;
  body: string;
  executiveFrom: { name: string; email: string };
  onClose: () => void;
  onInsertBody: (text: string) => void;
  onUseSubject: (text: string) => void;
  onApplyDraft: (subjectLine: string | undefined, bodyText: string) => void;
  onSendDemo?: (draft?: { subject?: string; body: string }) => void;
  sendDisabled?: boolean;
}) {
  const { activeWorkspace } = useWorkspace();
  const {
    addTask,
    updateTask,
    addContact,
    updateContact,
    deleteContact,
    addEvent,
    updateEvent,
    deleteEvent,
    markAllNotificationsRead,
    searchRecords,
    contactsForWorkspace,
  } = useWorkspaceData();

  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<AgentAttachment[]>(
    [],
  );
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [attachError, setAttachError] = useState<string | null>(null);

  const recipient = contactsForWorkspace.find(
    (c) => c.email?.toLowerCase() === to.trim().toLowerCase(),
  );
  const counterpart = {
    name: recipient?.fullName ?? to.split("@")[0] ?? "Recipient",
    email: to.trim() || "recipient@example.com",
  };

  const threadText = [
    "Composing a new outbound email (not replying to a thread).",
    `To: ${counterpart.name} <${counterpart.email}>`,
    `Subject: ${subject.trim() || "(empty)"}`,
    "",
    "Current draft body:",
    body.trim() || "(empty)",
  ].join("\n");

  const buildContext = useCallback(
    () => ({
      ...buildAgentContextFromStorage(
        activeWorkspace.id,
        activeWorkspace.displayName,
      ),
      mailFocus: {
        subject: subject.trim() || "New message",
        fromName: counterpart.name,
        fromEmail: counterpart.email,
        executiveName: executiveFrom.name,
        executiveEmail: executiveFrom.email,
        threadText,
        composeOutbound: true,
      },
    }),
    [
      activeWorkspace.id,
      activeWorkspace.displayName,
      counterpart.name,
      counterpart.email,
      executiveFrom,
      subject,
      threadText,
    ],
  );

  const getExecutor = useCallback((): AgentToolExecutor => {
    const rec = loadRecords();
    const ws = activeWorkspace.id;
    return {
      workspaceId: ws,
      addTask,
      updateTask,
      addContact,
      updateContact,
      deleteContact,
      addEvent,
      updateEvent,
      deleteEvent,
      saveMailDraft: (input) => {
        const d = saveMailDraft({
          workspaceId: ws,
          to: input.to,
          subject: input.subject,
          body: input.body,
        });
        return { savedAt: d?.savedAt ?? new Date().toISOString() };
      },
      markAllNotificationsRead,
      tasks: rec.tasks.filter((t) => t.workspaceId === ws),
      contacts: rec.contacts.filter((c) => c.workspaceId === ws),
      events: rec.events
        .filter((e) => e.workspaceId === ws)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
      notifications: rec.notifications
        .filter((n) => n.workspaceId === ws)
        .map((n) => ({ id: n.id, title: n.title, read: n.read })),
      emailAccountCount: loadEmailAccounts().filter((a) => a.workspaceId === ws)
        .length,
      searchRecords,
    };
  }, [
    activeWorkspace.id,
    addTask,
    updateTask,
    addContact,
    updateContact,
    deleteContact,
    addEvent,
    updateEvent,
    deleteEvent,
    markAllNotificationsRead,
    searchRecords,
  ]);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setRecording(false);
  }, []);

  const addFiles = useCallback(
    async (files: FileList | null, kind: "file" | "image") => {
      if (!files?.length) return;
      setAttachError(null);
      try {
        const next: AgentAttachment[] = [];
        for (const file of Array.from(files)) {
          next.push(
            await fileToAttachment(file, kind === "image" ? "image" : "file"),
          );
        }
        setPendingAttachments((prev) => [...prev, ...next]);
      } catch (e) {
        setAttachError(e instanceof Error ? e.message : "Could not attach.");
      }
    },
    [],
  );

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const att = await blobToAudioAttachment(blob, "voice-compose.webm");
        setPendingAttachments((p) => [...p, att]);
        setRecordSeconds(0);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = window.setInterval(
        () => setRecordSeconds((s) => s + 1),
        1000,
      );
    } catch {
      setMessages((m) => [
        ...m,
        {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: "Microphone access is needed for voice.",
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  }, []);

  async function send(
    text: string,
    attachments: AgentAttachment[] = [],
    history = messages,
  ) {
    const trimmed = text.trim();
    if ((!trimmed && !attachments.length) || busy) return;
    setBusy(true);
    const userMsg: AgentMessage = {
      id: `msg-${crypto.randomUUID()}`,
      role: "user",
      content: trimmed || "Shared attachments",
      attachments: attachments.length ? attachments : undefined,
      createdAt: new Date().toISOString(),
    };
    setMessages([...history, userMsg]);
    setInput("");
    setPendingAttachments([]);

    try {
      const { message } = await runAgentConversation({
        context: buildContext(),
        history,
        userText: trimmed,
        attachments,
        getExecutor,
        refreshContext: buildContext,
      });
      setMessages((m) => [
        ...m,
        {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: sanitizeAgentReply(message),
          createdAt: new Date().toISOString(),
        },
      ]);
      requestAnimationFrame(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      });
    } catch (e) {
      const content =
        e instanceof AgentRequestError && e.code === "rate_limit"
          ? e.message
          : "I couldn't reach Pöü right now. Try again in a moment.";
      setMessages((m) => [
        ...m,
        {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content,
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function quickPrompt(id: (typeof QUICK)[number]["id"]) {
    const prompts: Record<string, string> = {
      greet: `Give 2–3 short greeting email ideas from ${executiveFrom.name} to ${counterpart.name}. Each idea must use Subject: and Body: lines in your reply. Friendly and professional.`,
      draft: `Write one complete outbound email from ${executiveFrom.name} to ${counterpart.name}. Reply with Subject: and Body: only — no tools.`,
      subj: `Suggest 3 subject lines for an email to ${counterpart.name}, each with a one-sentence Body: preview. Use Subject: and Body: format.`,
    };
    void send(prompts[id]!);
  }

  const canSend =
    !busy &&
    !recording &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-[0_8px_30px_-12px_rgba(104,66,194,0.25)]">
      <header className="flex items-start justify-between gap-2 border-b border-border bg-gradient-to-r from-accent-soft/50 to-surface px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <PouAvatar size="sm" animated variant="bot" className="!h-8 !w-8 rounded-lg" />
          <div>
            <p className="text-sm font-semibold text-foreground">Pöü · agentic</p>
            <p className="line-clamp-1 text-[11px] text-muted">
              {subject.trim() || "New message"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1.5 text-muted hover:bg-background"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </header>

      <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
        {QUICK.map((q) => (
          <button
            key={q.id}
            type="button"
            disabled={busy}
            onClick={() => quickPrompt(q.id)}
            className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium text-foreground hover:border-accent/30 hover:bg-accent-soft/40"
          >
            {q.label}
          </button>
        ))}
      </div>

      <div
        ref={scrollRef}
        className="max-h-52 min-w-0 space-y-2 overflow-x-hidden overflow-y-auto px-3 py-2.5"
      >
        {messages.length === 0 ? (
          <p className="text-center text-[11px] text-muted">
            Draft the message, sharpen the subject, or ask by voice.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex w-full min-w-0 gap-2",
                m.role === "user" ? "flex-row-reverse" : "flex-row",
              )}
            >
              {m.role === "assistant" ? (
                <PouAvatar
                  size="sm"
                  animated={false}
                  variant="bot"
                  className="!h-6 !w-6 shrink-0 rounded-md"
                />
              ) : (
                <div className="w-6 shrink-0" />
              )}
              <div
                className={cn(
                  "min-w-0 max-w-[min(85%,calc(100%-2rem))] overflow-hidden rounded-xl px-2.5 py-2 text-[12px] leading-snug",
                  m.role === "assistant"
                    ? "border border-border bg-background text-foreground"
                    : "bg-accent text-white",
                )}
              >
                {m.content ? (
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {m.content}
                  </p>
                ) : null}
                {m.attachments?.length ? (
                  <AgentAttachmentList
                    attachments={m.attachments}
                    isUser={m.role === "user"}
                    hasText={Boolean(m.content)}
                    compact
                  />
                ) : null}
                {m.role === "assistant" ? (
                  <ComposeAssistantActions
                    content={m.content}
                    onInsertBody={onInsertBody}
                    onUseSubject={onUseSubject}
                    onApplyDraft={onApplyDraft}
                    onSendDemo={onSendDemo}
                    sendDisabled={sendDisabled}
                    recipientName={counterpart.name}
                  />
                ) : null}
              </div>
            </div>
          ))
        )}
        {busy ? (
          <p className="text-center text-[11px] text-muted">Pöü is thinking…</p>
        ) : null}
      </div>

      {attachError ? (
        <p className="border-t border-border px-3 py-1 text-[10px] text-[var(--pou-error)]">
          {attachError}
        </p>
      ) : null}

      <div className="flex items-center gap-1 border-t border-border px-2 py-1.5">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={(e) => {
            void addFiles(e.target.files, "file");
            e.target.value = "";
          }}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          multiple
          onChange={(e) => {
            void addFiles(e.target.files, "image");
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={busy || recording}
          onClick={() => fileInputRef.current?.click()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50"
          aria-label="Attach file"
        >
          <FileText className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={busy || recording}
          onClick={() => imageInputRef.current?.click()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50"
          aria-label="Attach photo"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </button>
        {recording ? (
          <span className="flex min-h-8 flex-1 items-center gap-1.5 px-2 text-[11px] text-muted">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pou-error)]" />
            Recording {recordSeconds}s
          </span>
        ) : (
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            placeholder="Ask Pöü…"
            className="min-h-8 min-w-0 flex-1 rounded-lg bg-background px-2.5 text-[13px] outline-none placeholder:text-muted"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input, pendingAttachments);
              }
            }}
          />
        )}
        <button
          type="button"
          disabled={busy}
          onClick={recording ? stopRecording : () => void startRecording()}
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50",
            recording && "text-[var(--pou-error)]",
          )}
          aria-label="Voice"
        >
          <Mic className="h-4 w-4" />
        </button>
        <Button
          type="button"
          disabled={!canSend}
          size="sm"
          className="h-8 w-8 shrink-0 rounded-full p-0"
          onClick={() => void send(input, pendingAttachments)}
        >
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function ComposeAssistantActions({
  content,
  onInsertBody,
  onUseSubject,
  onApplyDraft,
  onSendDemo,
  sendDisabled,
  recipientName,
}: {
  content: string;
  onInsertBody: (text: string) => void;
  onUseSubject: (text: string) => void;
  onApplyDraft: (subjectLine: string | undefined, bodyText: string) => void;
  onSendDemo?: (draft?: { subject?: string; body: string }) => void;
  sendDisabled?: boolean;
  recipientName: string;
}) {
  const drafts = parseComposeAgentReply(content);
  const first = firstComposeDraft(content);

  return (
    <div className="mt-2 flex flex-wrap gap-1 border-t border-border/80 pt-2">
      {first ? (
        <>
          <ActionChip
            onClick={() =>
              onApplyDraft(first.subject, first.body)
            }
          >
            Insert subject + body
          </ActionChip>
          <ActionChip onClick={() => onInsertBody(first.body)}>
            Insert body only
          </ActionChip>
          {first.subject ? (
            <ActionChip onClick={() => onUseSubject(first.subject!)}>
              Use subject
            </ActionChip>
          ) : null}
          {onSendDemo ? (
            <ActionChip
              onClick={() => {
                onApplyDraft(first.subject, first.body);
                onSendDemo({ subject: first.subject, body: first.body });
              }}
              disabled={sendDisabled}
            >
              {`Send to ${recipientName.split(" ")[0] ?? recipientName}`}
            </ActionChip>
          ) : null}
        </>
      ) : (
        <>
          <ActionChip onClick={() => onInsertBody(content)}>
            Insert message
          </ActionChip>
          {content.length < 120 && !content.includes("\n\n") ? (
            <ActionChip
              onClick={() => onUseSubject(content.split("\n")[0]!.trim())}
            >
              Use as subject
            </ActionChip>
          ) : null}
        </>
      )}
      {drafts.length > 1 ? (
        <span className="w-full text-[10px] text-muted">
          {drafts.length} ideas — Insert uses the first Subject/Body block.
        </span>
      ) : null}
    </div>
  );
}

function ActionChip({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-deep hover:bg-accent/15 disabled:opacity-50"
    >
      {children}
    </button>
  );
}