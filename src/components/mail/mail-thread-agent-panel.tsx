"use client";

import { AgentAttachmentList } from "@/components/agent/agent-attachment-display";
import type { AgentAttachment } from "@/lib/agent-attachments";
import {
  blobToAudioAttachment,
  fileToAttachment,
  formatFileSize,
} from "@/lib/agent-attachments";
import { openAgentAttachment } from "@/lib/agent-attachment-actions";
import { PouAvatar } from "@/components/agent/pou-avatar";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { buildAgentContextFromStorage } from "@/lib/agent-context-from-storage";
import type { AgentMessage } from "@/lib/agent-chat-storage";
import { AgentRequestError, runAgentConversation } from "@/lib/agent-client";
import type { AgentToolExecutor } from "@/lib/agent-tool-executor";
import { loadEmailAccounts } from "@/lib/email-accounts-storage";
import { loadRecords } from "@/lib/records-storage";
import { saveMailDraft } from "@/lib/mail-drafts-storage";
import { sanitizeAgentReply } from "@/lib/agent-sanitize-reply";
import type { MailMessage } from "@/lib/mail-messages-storage";
import { FileText, Image as ImageIcon, Mic, SendHorizontal, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const QUICK = [
  { id: "sum", label: "Summarize" },
  { id: "exp", label: "Explain" },
  { id: "draft", label: "Draft reply" },
] as const;

export function MailThreadAgentWidget({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpenChange(!open)}
      className={cn(
        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors",
        open
          ? "bg-accent text-white shadow-sm"
          : "text-accent hover:bg-accent-soft/60",
      )}
      aria-expanded={open}
      aria-label={open ? "Close Pöü agent" : "Open Pöü agent for this email"}
      title="Pöü agent"
    >
      <PouAvatar
        size="sm"
        animated={false}
        variant="bot"
        className={cn(
          "!h-6 !w-6 rounded-full border-0 bg-transparent shadow-none",
          open && "text-white",
        )}
      />
    </button>
  );
}

export function MailThreadAgentPanel({
  head,
  thread,
  counterpart,
  executiveFrom,
  onClose,
  onInsertReply,
  onSendReply,
  autoPrompt,
  onAutoPromptHandled,
}: {
  head: MailMessage;
  thread: MailMessage[];
  counterpart: { name: string; email: string };
  executiveFrom: { name: string; email: string };
  onClose: () => void;
  onInsertReply: (text: string) => void;
  onSendReply: (text: string) => void;
  autoPrompt?: string | null;
  onAutoPromptHandled?: () => void;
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
  } = useWorkspaceData();

  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [input, setInput] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<
    AgentAttachment[]
  >([]);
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

  const threadText = thread
    .map(
      (m) =>
        `${m.fromName} <${m.fromEmail}> (${m.receivedAt.slice(0, 16)}):\n${m.body}`,
    )
    .join("\n\n---\n\n");

  const buildContext = useCallback(
    () => ({
      ...buildAgentContextFromStorage(
        activeWorkspace.id,
        activeWorkspace.displayName,
      ),
      mailFocus: {
        subject: head.subject,
        fromName: counterpart.name,
        fromEmail: counterpart.email,
        executiveName: executiveFrom.name,
        executiveEmail: executiveFrom.email,
        threadText,
      },
    }),
    [
      activeWorkspace.id,
      activeWorkspace.displayName,
      head.subject,
      counterpart,
      executiveFrom,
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
        const att = await blobToAudioAttachment(blob, "voice-to-pou.webm");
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
    const userText =
      trimmed ||
      "I sent a voice note about this email — use it with the thread context.";
    setBusy(true);
    const userMsg: AgentMessage = {
      id: `msg-${crypto.randomUUID()}`,
      role: "user",
      content: attachments.some((a) => a.kind === "audio")
        ? `🎤 ${userText}`
        : attachments.length && !trimmed
          ? "Shared attachments"
          : userText,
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
        userText,
        attachments,
        getExecutor,
        refreshContext: buildContext,
      });
      const assistantMsg: AgentMessage = {
        id: `msg-${crypto.randomUUID()}`,
        role: "assistant",
        content: sanitizeAgentReply(message),
        createdAt: new Date().toISOString(),
      };
      setMessages((m) => [...m, assistantMsg]);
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

  const autoHandled = useRef(false);

  useEffect(() => {
    autoHandled.current = false;
  }, [head.threadId]);

  useEffect(() => {
    const text = autoPrompt?.trim();
    if (!text || autoHandled.current || busy) return;
    autoHandled.current = true;
    onAutoPromptHandled?.();
    void send(text, [], []);
  }, [autoPrompt, busy, onAutoPromptHandled]);

  function quickPrompt(id: (typeof QUICK)[number]["id"]) {
    const prompts: Record<string, string> = {
      sum: "Summarize this email thread in 3 short bullets for the operator.",
      exp: "Explain what the sender wants and what we should do next.",
      draft: `Write the email reply body only (no subject line, no signature block with placeholders). From ${executiveFrom.name} to ${counterpart.name} re: "${head.subject}". Put the full reply text in your message — do not use any tools or save to drafts.`,
    };
    void send(prompts[id]!);
  }

  const canSend =
    !busy &&
    !recording &&
    (input.trim().length > 0 || pendingAttachments.length > 0);

  return (
    <div className="mb-2 overflow-hidden rounded-xl border border-border bg-surface shadow-[0_8px_30px_-12px_rgba(104,66,194,0.25)]">
      <header className="flex items-start justify-between gap-2 border-b border-border bg-gradient-to-r from-accent-soft/50 to-surface px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <PouAvatar size="sm" animated variant="bot" className="!h-8 !w-8 rounded-lg" />
          <div>
            <p className="text-sm font-semibold text-foreground">Pöü · agentic</p>
            <p className="line-clamp-1 text-[11px] text-muted">{head.subject}</p>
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
        className="max-h-44 min-w-0 space-y-2.5 overflow-x-hidden overflow-y-auto px-3 py-2.5"
      >
        {messages.length === 0 ? (
          <p className="text-center text-[11px] text-muted">
            Summarize, explain, draft a reply, or use voice.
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
                  <div className="mt-2 flex flex-wrap gap-1 border-t border-border/80 pt-2">
                    <ActionChip onClick={() => onInsertReply(m.content)}>
                      Insert reply
                    </ActionChip>
                    <ActionChip onClick={() => onSendReply(m.content)}>
                      Send now
                    </ActionChip>
                  </div>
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
      {pendingAttachments.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 border-t border-border px-3 py-1.5">
          {pendingAttachments.map((a) => (
            <span
              key={a.id}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[10px]"
            >
              <button
                type="button"
                className="truncate font-medium hover:underline"
                onClick={() => openAgentAttachment(a)}
              >
                {a.name}
              </button>
              <span className="text-muted">· {formatFileSize(a.size)}</span>
              <button
                type="button"
                onClick={() =>
                  setPendingAttachments((p) => p.filter((x) => x.id !== a.id))
                }
                aria-label="Remove"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <form
        className="flex items-center gap-1 border-t border-border px-2 py-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input, pendingAttachments);
        }}
      >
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
        <div className="relative shrink-0">
          <button
            type="button"
            disabled={busy || recording}
            onClick={() => fileInputRef.current?.click()}
            className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50"
            aria-label="Attach file"
            title="File"
          >
            <FileText className="h-3.5 w-3.5" />
          </button>
        </div>
        <button
          type="button"
          disabled={busy || recording}
          onClick={() => imageInputRef.current?.click()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50"
          aria-label="Attach photo"
          title="Photo"
        >
          <ImageIcon className="h-3.5 w-3.5" />
        </button>
        {recording ? (
          <span className="flex min-h-8 flex-1 items-center gap-1.5 px-2 text-[11px] text-muted">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--pou-error)]" />
            Recording {recordSeconds}s — tap mic to stop
          </span>
        ) : (
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            placeholder="Ask Pöü…"
            className="min-h-8 min-w-0 flex-1 rounded-lg bg-background px-2.5 text-[13px] outline-none placeholder:text-muted"
          />
        )}
        <button
          type="button"
          disabled={busy}
          onClick={
            recording ? stopRecording : () => void startRecording()
          }
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50",
            recording && "text-[var(--pou-error)]",
          )}
          aria-label="Voice"
        >
          <Mic className="h-4 w-4" />
        </button>
        <Button
          type="submit"
          disabled={!canSend}
          size="sm"
          className="h-8 w-8 shrink-0 rounded-full p-0"
        >
          <SendHorizontal className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

function ActionChip({
  children,
  onClick,
}: {
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-deep hover:bg-accent/15"
    >
      {children}
    </button>
  );
}