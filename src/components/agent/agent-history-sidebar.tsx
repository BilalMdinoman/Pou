"use client";

import { useAgentChat } from "@/components/providers/agent-chat-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MessageSquarePlus, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function AgentHistorySidebar({
  className,
  onClose,
}: {
  className?: string;
  onClose?: () => void;
}) {
  const {
    threads,
    activeThreadId,
    newChat,
    selectThread,
    renameThread,
    deleteThread,
  } = useAgentChat();

  return (
    <aside
      className={cn(
        "flex w-full shrink-0 flex-col border-border bg-surface sm:w-64 sm:border-r lg:w-72",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-3">
        <p className="text-sm font-semibold text-foreground">Chats</p>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 gap-1.5 px-2 text-xs"
            onClick={newChat}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New
          </Button>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-accent-soft/50 lg:hidden"
              aria-label="Close chat list"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {threads.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted">No chats yet</p>
        ) : (
          <ul className="space-y-0.5">
            {threads.map((t) => (
              <ThreadRow
                key={t.id}
                id={t.id}
                title={t.title}
                active={t.id === activeThreadId}
                onSelect={() => {
                  selectThread(t.id);
                  onClose?.();
                }}
                onRename={(title) => renameThread(t.id, title)}
                onDelete={() => deleteThread(t.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function ThreadRow({
  id,
  title,
  active,
  onSelect,
  onRename,
  onDelete,
}: {
  id: string;
  title: string;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(title);
  }, [title]);

  useEffect(() => {
    if (!menuOpen) return;
    function onDoc(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [menuOpen]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function commitRename() {
    onRename(draft);
    setEditing(false);
    setMenuOpen(false);
  }

  return (
    <li className="relative">
      {editing ? (
        <div className="flex items-center gap-1 rounded-lg border border-accent/40 bg-background px-2 py-1">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") {
                setDraft(title);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-foreground outline-none"
          />
          <button
            type="button"
            onClick={commitRename}
            className="text-[10px] font-medium text-accent"
          >
            Save
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "group flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors",
            active
              ? "bg-accent-soft text-accent-deep"
              : "text-foreground hover:bg-accent-soft/40",
          )}
        >
          <span className="min-w-0 flex-1 truncate text-xs font-medium">{title}</span>
          <div
            ref={menuRef}
            className="relative shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-md text-muted opacity-0 transition-opacity",
                "group-hover:opacity-100",
                (menuOpen || active) && "opacity-100",
              )}
              aria-label="Chat options"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {menuOpen ? (
              <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-border bg-surface py-1 shadow-lg">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-foreground hover:bg-accent-soft/50"
                  onClick={() => {
                    setEditing(true);
                    setMenuOpen(false);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[var(--pou-error)] hover:bg-[var(--pou-error)]/10"
                  onClick={() => {
                    onDelete();
                    setMenuOpen(false);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            ) : null}
          </div>
        </button>
      )}
    </li>
  );
}