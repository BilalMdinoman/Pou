"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { useWorkspaceData } from "@/components/providers/workspace-data-provider";
import { primaryNav } from "@/config/navigation";
import { cn } from "@/lib/cn";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

export function HeaderSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { workspaces, setActiveWorkspaceId } = useWorkspace();
  const { searchRecords } = useWorkspaceData();

  const openPalette = useCallback(() => {
    setQuery("");
    setOpen(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  const navHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return primaryNav;
    return primaryNav.filter((item) => item.label.toLowerCase().includes(q));
  }, [query]);

  const workspaceHits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return workspaces.filter(
      (w) =>
        w.displayName.toLowerCase().includes(q) ||
        (w.organization?.toLowerCase().includes(q) ?? false),
    );
  }, [query, workspaces]);

  const { tasks, contacts } = useMemo(
    () => searchRecords(query),
    [query, searchRecords],
  );

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted hover:bg-accent-soft sm:w-auto sm:gap-2 sm:px-2.5"
        aria-label="Search"
      >
        <Search className="h-4 w-4" />
        <span className="hidden text-sm sm:inline">Search</span>
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-[90] cursor-default bg-foreground/20 backdrop-blur-[1px]"
            aria-label="Close search"
            onClick={() => setOpen(false)}
          />
          <div className="fixed left-1/2 top-[14%] z-[91] w-[min(100vw-2rem,32rem)] -translate-x-1/2 rounded-xl border border-border bg-surface shadow-2xl">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, executives, tasks, contacts…"
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
              />
            </div>
            <div className="max-h-[min(60vh,22rem)] overflow-y-auto p-2">
              <ResultGroup title="Go to">
                {navHits.map((item) => (
                  <ResultRow
                    key={item.href}
                    label={item.label}
                    meta="Page"
                    onSelect={() => go(item.href)}
                  />
                ))}
              </ResultGroup>

              {workspaceHits.length > 0 ? (
                <ResultGroup title="Executives">
                  {workspaceHits.map((ws) => (
                    <ResultRow
                      key={ws.id}
                      label={ws.displayName}
                      meta={ws.organization ?? "Workspace"}
                      onSelect={() => {
                        setActiveWorkspaceId(ws.id);
                        setOpen(false);
                      }}
                    />
                  ))}
                </ResultGroup>
              ) : null}

              {tasks.length > 0 ? (
                <ResultGroup title="Tasks">
                  {tasks.slice(0, 8).map((t) => (
                    <ResultRow
                      key={t.id}
                      label={t.title}
                      meta={t.dueDate ? `Due ${t.dueDate}` : t.status}
                      onSelect={() => go("/tasks")}
                    />
                  ))}
                </ResultGroup>
              ) : null}

              {contacts.length > 0 ? (
                <ResultGroup title="Contacts">
                  {contacts.slice(0, 8).map((c) => (
                    <ResultRow
                      key={c.id}
                      label={c.fullName}
                      meta={c.organization ?? "Contact"}
                      onSelect={() => go("/contacts")}
                    />
                  ))}
                </ResultGroup>
              ) : null}

              {query &&
              navHits.length === 0 &&
              workspaceHits.length === 0 &&
              tasks.length === 0 &&
              contacts.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted">
                  No results for &ldquo;{query}&rdquo;
                </p>
              ) : null}
            </div>
          </div>
        </>
      )}
    </>
  );
}

function ResultGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-2">
      <p className="px-2 py-1 text-xs font-medium uppercase tracking-wide text-muted">
        {title}
      </p>
      {children}
    </div>
  );
}

function ResultRow({
  label,
  meta,
  onSelect,
}: {
  label: string;
  meta: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm",
        "hover:bg-accent-soft/70",
      )}
    >
      <span className="truncate font-medium text-foreground">{label}</span>
      <span className="shrink-0 text-xs text-muted">{meta}</span>
    </button>
  );
}