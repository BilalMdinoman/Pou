"use client";

import type { AgentAttachment } from "@/lib/agent-attachments";
import {
  blobToAudioAttachment,
  fileToAttachment,
  formatFileSize,
} from "@/lib/agent-attachments";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  FileText,
  Image as ImageIcon,
  Mic,
  Plus,
  SendHorizontal,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";

export function AgentChatComposer({
  onSend,
  disabled,
  busy,
}: {
  onSend: (text: string, attachments: AgentAttachment[]) => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<AgentAttachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [attachOpen, setAttachOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const attachBtnRef = useRef<HTMLButtonElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const frozen = disabled || busy;

  const canSend =
    !frozen && (text.trim().length > 0 || attachments.length > 0) && !recording;

  const positionAttachMenu = useCallback(() => {
    const btn = attachBtnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    setMenuPos({
      left: r.left,
      top: r.top - 8,
    });
  }, []);

  useEffect(() => {
    if (!attachOpen) return;
    positionAttachMenu();
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (
        attachMenuRef.current?.contains(t) ||
        attachBtnRef.current?.contains(t)
      ) {
        return;
      }
      setAttachOpen(false);
    }
    function onScroll() {
      positionAttachMenu();
    }
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("resize", onScroll);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [attachOpen, positionAttachMenu]);

  const addFiles = useCallback(async (files: FileList | null, kind: "file" | "image") => {
    if (!files?.length) return;
    setError(null);
    setAttachOpen(false);
    try {
      const next: AgentAttachment[] = [];
      for (const file of Array.from(files)) {
        next.push(await fileToAttachment(file, kind === "image" ? "image" : "file"));
      }
      setAttachments((prev) => [...prev, ...next]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not attach file.");
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current = null;
    setRecording(false);
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    setAttachOpen(false);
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
        try {
          const att = await blobToAudioAttachment(
            blob,
            `voice-${new Date().toISOString().slice(11, 19).replace(/:/g, "-")}.webm`,
          );
          setAttachments((prev) => [...prev, att]);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Could not save recording.");
        }
        setRecordSeconds(0);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError("Microphone access is needed for voice messages.");
    }
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    onSend(text.trim(), attachments);
    setText("");
    setAttachments([]);
    setError(null);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) {
        onSend(text.trim(), attachments);
        setText("");
        setAttachments([]);
      }
    }
  }

  return (
    <div className="relative z-20 min-w-0 shrink-0 overflow-x-hidden px-3 pb-4 pt-2 sm:px-4">
      {error ? (
        <p className="mb-2 text-center text-xs text-[var(--pou-error)]">{error}</p>
      ) : null}

      {attachments.length > 0 ? (
        <div className="mx-auto mb-2 flex max-w-3xl flex-wrap gap-2 px-1">
          {attachments.map((a) => (
            <ComposerAttachmentPreview
              key={a.id}
              attachment={a}
              onRemove={() =>
                setAttachments((prev) => prev.filter((x) => x.id !== a.id))
              }
            />
          ))}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="mx-auto max-w-3xl">
        <div
          className={cn(
            "pou-composer-bar flex min-w-0 items-end gap-1.5 rounded-[1.35rem] border border-accent/15 bg-surface px-2 py-2 sm:gap-2 sm:px-3",
            "shadow-[0_4px_24px_-4px_rgba(104,66,194,0.12)]",
            "focus-within:border-accent/35 focus-within:shadow-[0_6px_28px_-4px_rgba(104,66,194,0.18)]",
            recording && "border-[var(--pou-error)]/30 bg-[var(--pou-error)]/[0.03]",
          )}
        >
          <button
            ref={attachBtnRef}
            type="button"
            disabled={frozen || recording}
            onClick={() => {
              setAttachOpen((v) => {
                const next = !v;
                if (next) requestAnimationFrame(() => positionAttachMenu());
                return next;
              });
            }}
            className={cn(
              "mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background text-muted transition-all",
              "hover:border-accent/30 hover:bg-accent-soft/60 hover:text-accent disabled:opacity-40",
              attachOpen && "border-accent/40 bg-accent-soft text-accent",
            )}
            aria-label="Add attachment"
            aria-expanded={attachOpen}
          >
            <Plus className="h-4 w-4" strokeWidth={2.25} />
          </button>

          {recording ? (
            <div className="mb-0.5 flex min-h-[38px] flex-1 items-center gap-2 py-2 text-sm text-foreground">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[var(--pou-error)]" />
              <span className="tabular-nums text-muted">Recording {recordSeconds}s</span>
              <span className="hidden text-xs text-muted sm:inline">
                Tap mic to stop
              </span>
            </div>
          ) : (
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={frozen}
              placeholder="Ask Pöü anything…"
              rows={1}
              className="mb-0.5 max-h-36 min-h-[38px] flex-1 resize-none bg-transparent py-2 text-sm leading-relaxed text-foreground outline-none placeholder:text-muted/80"
            />
          )}

          <button
            type="button"
            disabled={frozen}
            onClick={recording ? stopRecording : () => void startRecording()}
            className={cn(
              "mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/80 bg-background text-muted transition-all",
              "hover:border-accent/30 hover:bg-accent-soft/60 hover:text-accent disabled:opacity-40",
              recording &&
                "border-[var(--pou-error)]/50 bg-[var(--pou-error)]/15 text-[var(--pou-error)] ring-2 ring-[var(--pou-error)]/25",
            )}
            aria-label={recording ? "Stop recording" : "Voice message"}
          >
            <Mic className={cn("h-4 w-4", recording && "animate-pulse")} />
          </button>

          <Button
            type="submit"
            disabled={!canSend}
            size="sm"
            className="mb-0.5 h-9 w-9 shrink-0 rounded-full p-0 shadow-sm"
            aria-label="Send"
          >
            <SendHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </form>

      {attachOpen && menuPos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={attachMenuRef}
              className="fixed z-[200] w-48 -translate-y-full rounded-xl border border-border bg-surface py-1 shadow-xl"
              style={{ left: menuPos.left, top: menuPos.top }}
            >
              <AttachMenuItem
                icon={<FileText className="h-4 w-4" />}
                label="Upload files"
                onClick={() => fileInputRef.current?.click()}
              />
              <AttachMenuItem
                icon={<ImageIcon className="h-4 w-4" />}
                label="Upload photos"
                onClick={() => imageInputRef.current?.click()}
              />
            </div>,
            document.body,
          )
        : null}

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
        className="hidden"
        accept="image/*"
        multiple
        onChange={(e) => {
          void addFiles(e.target.files, "image");
          e.target.value = "";
        }}
      />
    </div>
  );
}

function AttachMenuItem({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm text-foreground hover:bg-accent-soft/50"
    >
      <span className="text-muted">{icon}</span>
      {label}
    </button>
  );
}

function ComposerAttachmentPreview({
  attachment,
  onRemove,
}: {
  attachment: AgentAttachment;
  onRemove: () => void;
}) {
  if (attachment.kind === "image") {
    return (
      <div className="group relative h-16 w-16 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={attachment.dataUrl}
          alt=""
          className="h-full w-full object-cover"
        />
        <RemoveBadge onRemove={onRemove} />
      </div>
    );
  }

  return (
    <div className="group relative flex max-w-[200px] items-center gap-2 rounded-xl border border-border bg-surface py-1.5 pl-2 pr-8 text-xs shadow-sm">
      {attachment.kind === "audio" ? (
        <Mic className="h-3.5 w-3.5 shrink-0 text-accent" />
      ) : (
        <FileText className="h-3.5 w-3.5 shrink-0 text-accent" />
      )}
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{attachment.name}</p>
        <p className="text-[10px] text-muted">{formatFileSize(attachment.size)}</p>
      </div>
      <RemoveBadge onRemove={onRemove} className="right-1 top-1/2 -translate-y-1/2" />
    </div>
  );
}

function RemoveBadge({
  onRemove,
  className,
}: {
  onRemove: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label="Remove attachment"
      className={cn(
        "absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-background/90 text-muted shadow-sm",
        "hover:text-foreground",
        className,
      )}
    >
      <X className="h-3 w-3" />
    </button>
  );
}