"use client";

import type { AgentAttachment } from "@/lib/agent-attachments";
import {
  blobToAudioAttachment,
  fileToAttachment,
  formatFileSize,
} from "@/lib/agent-attachments";
import {
  openAgentAttachment,
  saveAgentAttachment,
} from "@/lib/agent-attachment-actions";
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
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export function MailReplyComposer({
  onSend,
  disabled,
  value,
  onChange,
  agentToggle,
}: {
  onSend: (text: string, attachments: AgentAttachment[]) => void;
  disabled?: boolean;
  value: string;
  onChange: (v: string) => void;
  agentToggle?: ReactNode;
}) {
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

  const canSend =
    !disabled &&
    (value.trim().length > 0 || attachments.length > 0) &&
    !recording;

  const positionAttachMenu = useCallback(() => {
    const btn = attachBtnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    setMenuPos({ left: r.left, top: r.top - 8 });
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
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [attachOpen, positionAttachMenu]);

  const addFiles = useCallback(
    async (files: FileList | null, kind: "file" | "image") => {
      if (!files?.length) return;
      setAttachOpen(false);
      try {
        const next: AgentAttachment[] = [];
        for (const file of Array.from(files)) {
          next.push(
            await fileToAttachment(file, kind === "image" ? "image" : "file"),
          );
        }
        setAttachments((prev) => [...prev, ...next]);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not attach.");
      }
    },
    [],
  );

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
        const att = await blobToAudioAttachment(blob, "voice-note.webm");
        setAttachments((prev) => [...prev, att]);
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
      setError("Microphone access is required for voice notes.");
    }
  }, []);

  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!canSend) return;
    onSend(value.trim(), attachments);
    onChange("");
    setAttachments([]);
    setError(null);
  }

  return (
    <div className="relative">
      {error ? (
        <p className="mb-1 text-[11px] text-[var(--pou-error)]">{error}</p>
      ) : null}
      {attachments.length > 0 ? (
        <div className="mb-1 flex flex-wrap gap-1">
          {attachments.map((a) => (
            <span
              key={a.id}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-surface px-1.5 py-0.5 text-[10px]"
            >
              <button
                type="button"
                className="truncate font-medium hover:underline"
                onClick={() => openAgentAttachment(a)}
              >
                {a.name}
              </button>
              <button
                type="button"
                className="text-accent hover:underline"
                onClick={() => saveAgentAttachment(a)}
              >
                Save
              </button>
              <span className="text-muted">{formatFileSize(a.size)}</span>
              <button
                type="button"
                onClick={() =>
                  setAttachments((p) => p.filter((x) => x.id !== a.id))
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
        onSubmit={submit}
        className={cn(
          "flex items-center gap-0.5 rounded-[1.15rem] border border-border bg-background px-1 py-0.5",
          "shadow-sm focus-within:border-accent/30 focus-within:ring-2 focus-within:ring-accent/10",
          recording && "border-[var(--pou-error)]/40",
        )}
      >
        <button
          ref={attachBtnRef}
          type="button"
          disabled={disabled || recording}
          onClick={() => {
            setAttachOpen((v) => {
              const next = !v;
              if (next) requestAnimationFrame(positionAttachMenu);
              return next;
            });
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50"
          aria-label="Attach"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        {agentToggle ? (
          <div className="flex shrink-0 items-center">{agentToggle}</div>
        ) : null}

        {recording ? (
          <span className="flex h-7 min-w-0 flex-1 items-center gap-1.5 px-1 text-[11px] text-muted">
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[var(--pou-error)]" />
            Recording {recordSeconds}s
          </span>
        ) : (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={1}
            placeholder="Reply…"
            disabled={disabled}
            className="max-h-16 min-h-7 flex-1 resize-none bg-transparent px-1 py-1.5 text-[13px] leading-tight outline-none placeholder:text-muted"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
          />
        )}

        <button
          type="button"
          disabled={disabled}
          onClick={recording ? stopRecording : () => void startRecording()}
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-accent-soft/50",
            recording && "text-[var(--pou-error)]",
          )}
          aria-label="Voice"
        >
          <Mic className="h-3.5 w-3.5" />
        </button>

        <Button
          type="submit"
          disabled={!canSend}
          size="sm"
          className="h-7 w-7 shrink-0 rounded-full p-0"
        >
          <SendHorizontal className="h-3.5 w-3.5" />
        </Button>
      </form>

      {attachOpen && menuPos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={attachMenuRef}
              className="fixed z-[200] w-40 -translate-y-full rounded-lg border border-border bg-surface py-1 shadow-lg"
              style={{ left: menuPos.left, top: menuPos.top }}
            >
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent-soft/50"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileText className="h-3.5 w-3.5" />
                Files
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent-soft/50"
                onClick={() => imageInputRef.current?.click()}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Photos
              </button>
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
        accept="image/*"
        className="hidden"
        multiple
        onChange={(e) => {
          void addFiles(e.target.files, "image");
          e.target.value = "";
        }}
      />
    </div>
  );
}