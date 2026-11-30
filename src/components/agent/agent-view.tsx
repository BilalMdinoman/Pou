"use client";

import { AgentChatComposer } from "@/components/agent/agent-chat-composer";
import { AgentHistorySidebar } from "@/components/agent/agent-history-sidebar";
import { AgentThinkingRow } from "@/components/agent/agent-thinking-row";
import { PouAvatar } from "@/components/agent/pou-avatar";
import { useAgentChat } from "@/components/providers/agent-chat-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { AgentAttachmentList } from "@/components/agent/agent-attachment-display";
import type { AgentMessage } from "@/lib/agent-chat-storage";
import { cn } from "@/lib/cn";
import { PanelLeft } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export function AgentView() {
  const { activeWorkspace } = useWorkspace();
  const {
    messages,
    thinkingLabel,
    suggestedPrompts,
    sendMessage,
    startBriefingChat,
    pendingApprovals,
    resolveApproval,
  } = useAgentChat();
  const searchParams = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const promptSentRef = useRef<string | null>(null);
  const startBriefingRef = useRef(startBriefingChat);
  startBriefingRef.current = startBriefingChat;
  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("briefing") !== "1") return;
    const lockKey = "pou-briefing-start";
    const last = Number(sessionStorage.getItem(lockKey) ?? 0);
    if (Date.now() - last < 2500) return;
    sessionStorage.setItem(lockKey, String(Date.now()));
    startBriefingRef.current();
  }, [searchParams]);

  useEffect(() => {
    if (searchParams.get("briefing") === "1") return;
    const prompt = searchParams.get("prompt");
    if (!prompt?.trim() || promptSentRef.current === prompt) return;
    promptSentRef.current = prompt;
    sendMessage(prompt.trim(), []);
  }, [searchParams, sendMessage]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, thinkingLabel]);

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] min-w-0 flex-col overflow-hidden overflow-x-hidden lg:-m-6 lg:h-[calc(100dvh-3.5rem)]">
      <div className="flex min-h-0 min-w-0 flex-1">
        <AgentHistorySidebar className="hidden lg:flex" />

        {historyOpen ? (
          <>
            <button
              type="button"
              className="fixed inset-0 z-30 bg-black/40 lg:hidden"
              aria-label="Close chats"
              onClick={() => setHistoryOpen(false)}
            />
            <AgentHistorySidebar
              className="fixed inset-y-0 left-0 z-40 max-w-[85vw] shadow-xl lg:hidden"
              onClose={() => setHistoryOpen(false)}
            />
          </>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-accent-soft/50 lg:hidden"
                aria-label="Open chat history"
              >
                <PanelLeft className="h-5 w-5" />
              </button>
              <PouAvatar size="sm" variant="bot" />
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground">Pöü</h2>
                <p className="truncate text-[11px] text-muted">
                  {activeWorkspace.displayName}
                </p>
              </div>
            </div>
          </header>

          <div
            ref={scrollRef}
            className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-4 sm:px-6"
          >
            {messages.length === 0 && !thinkingLabel ? (
              <Welcome
                executive={activeWorkspace.displayName}
                prompts={suggestedPrompts}
                onPick={(p) => sendMessage(p, [])}
              />
            ) : (
              <div className="mx-auto flex min-w-0 max-w-3xl flex-col gap-4 md:gap-6">
                {messages.map((m) => (
                  <MessageRow key={m.id} message={m} />
                ))}
                {thinkingLabel ? (
                  <AgentThinkingRow label={thinkingLabel} />
                ) : null}
              </div>
            )}
          </div>

          {pendingApprovals.length ? (
            <div className="shrink-0 border-t border-border bg-accent-soft/40 px-3 py-2 sm:px-6">
              <div className="mx-auto flex max-w-3xl flex-col gap-2">
                {pendingApprovals.map((item) => (
                  <div key={item.token} className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-foreground">{item.summary}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="rounded-md bg-accent px-3 py-1 text-xs font-medium text-white"
                        onClick={() => resolveApproval(item.token, true)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="rounded-md border border-border bg-background px-3 py-1 text-xs font-medium"
                        onClick={() => resolveApproval(item.token, false)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <AgentChatComposer onSend={sendMessage} busy={Boolean(thinkingLabel)} />
        </div>
      </div>
    </div>
  );
}

function Welcome({
  executive,
  prompts,
  onPick,
}: {
  executive: string;
  prompts: string[];
  onPick: (text: string) => void;
}) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center py-6 text-center sm:py-12">
      <PouAvatar size="lg" variant="bot" />
      <h3 className="mt-5 text-lg font-semibold text-foreground">
        How can I help with {executive}?
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Ask about tasks, calendar, or contacts. Use + to attach files, photos, or
        voice — stored in this chat until AI is connected.
      </p>
      <div className="mt-8 grid w-full min-w-0 grid-cols-1 gap-2 md:grid-cols-2">
        {prompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPick(p)}
            className="rounded-xl border border-border bg-surface px-4 py-3 text-left text-sm text-foreground transition-colors hover:border-accent/40 hover:bg-accent-soft/40"
          >
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageRow({ message }: { message: AgentMessage }) {
  const isUser = message.role === "user";
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(message.createdAt));

  return (
    <div
      className={cn(
        "flex w-full min-w-0 gap-2 md:gap-3",
        isUser ? "flex-row-reverse justify-start" : "flex-row",
      )}
    >
      {!isUser ? <PouAvatar size="sm" animated variant="bot" /> : <NavigationUserSpacer />}
      <div
        className={cn(
          "min-w-0 max-w-[calc(100%-2.5rem)] md:max-w-[min(100%,36rem)]",
          isUser ? "text-right" : "text-left",
        )}
      >
        <div
          className={cn(
            "inline-block max-w-full overflow-hidden rounded-2xl px-3 py-2.5 text-left text-sm leading-relaxed md:px-4 md:py-3",
            isUser
              ? "rounded-br-md bg-accent text-white"
              : "rounded-bl-md border border-border bg-surface text-foreground",
          )}
        >
          {message.content ? (
            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {message.content}
            </p>
          ) : null}
          {message.attachments?.length ? (
            <AgentAttachmentList
              attachments={message.attachments}
              isUser={isUser}
              hasText={Boolean(message.content)}
            />
          ) : null}
        </div>
        <p className={cn("mt-1 text-[10px] text-muted", isUser && "text-right")}>
          {time}
        </p>
      </div>
    </div>
  );
}

function NavigationUserSpacer() {
  return <div className="h-8 w-8 shrink-0" aria-hidden />;
}