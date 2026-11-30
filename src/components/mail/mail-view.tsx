"use client";

import { ComposeMailDialog } from "@/components/mail/compose-mail-dialog";
import { MailDraftEditor } from "@/components/mail/mail-draft-editor";
import { MailAvatar } from "@/components/mail/mail-avatar";
import { MailConversationPane } from "@/components/mail/mail-conversation-pane";
import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { APP_STORAGE_PURGED } from "@/lib/production-storage";
import { formatMailRelativeTime } from "@/lib/mail-format";
import { formatMailListPreview } from "@/lib/mail-sanitize";
import {
  MAIL_DRAFTS_EVENT,
  loadMailDrafts,
  upsertMailDraft,
  type MailDraft,
} from "@/lib/mail-drafts-storage";
import {
  markThreadOpened,
  openedThreadIds,
} from "@/lib/mail-opened-threads";
import { GMAIL_BUSY_NOTICE } from "@/lib/gmail-user-error";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import { GOOGLE_RECONNECT_EVENT } from "@/lib/mail-avatar-client";
import { loadMailBodies } from "@/lib/mail-body-store";
import {
  MAIL_STORAGE_EVENT,
  enrichThreadHeads,
  mailboxCounts,
  mailMessagesForWorkspace,
  markThreadRead,
  mergeMailMessagesById,
  threadMessages,
  workspaceMailMessages,
  purgeFakeSentMessages,
  type MailFolder,
  type MailMessage,
} from "@/lib/mail-messages-storage";
import { mailListRowIdentity, parseToField } from "@/lib/mail-list-identity";
import { moveMailThreads, syncThreadReadState, type MailMoveAction } from "@/lib/mail-modify-client";
import { runMailInboxSync, runMailSentSync, runMailThreadSync } from "@/lib/mail-sync-client";
import { rememberSenderPhoto } from "@/lib/sender-photo-cache";
import {
  AlertCircle,
  Archive,
  FileText,
  Inbox,
  Mail,
  Paperclip,
  PenSquare,
  Plus,
  RefreshCw,
  Search,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMinWidthMd } from "@/lib/use-media-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const folders = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "drafts", label: "Drafts", icon: FileText },
  { id: "starred", label: "Starred", icon: Star },
  { id: "sent", label: "Sent", icon: Send },
  { id: "archive", label: "Archive", icon: Archive },
] as const;

type FolderId = (typeof folders)[number]["id"];
type InboxFilter = "all" | "unread" | "starred";

function toMailFolder(folder: Exclude<FolderId, "drafts">): MailFolder {
  return folder;
}

function folderTitle(folder: FolderId) {
  return folders.find((f) => f.id === folder)?.label ?? "Mail";
}

function gmailThreadKey(threadId: string) {
  return threadId.startsWith("gmail-thread-")
    ? threadId.slice("gmail-thread-".length)
    : threadId;
}

export function MailView() {
  const { activeWorkspace } = useWorkspace();
  const {
    accountsForWorkspace,
    primaryAccount,
    connectGoogle,
    registerConnectedAccount,
    hydrated,
  } = useEmailAccounts();
  const searchParams = useSearchParams();
  const [activeFolder, setActiveFolder] = useState<FolderId>("inbox");
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>("all");
  const [listQuery, setListQuery] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [drafts, setDrafts] = useState<MailDraft[]>([]);
  const [mailReady, setMailReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null);
  const [mailRevision, setMailRevision] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncedThread, setSyncedThread] = useState<{
    threadId: string;
    messages: MailMessage[];
  } | null>(null);
  const [pickedThreads, setPickedThreads] = useState<string[]>([]);
  const [bodyOverlay, setBodyOverlay] = useState<
    Record<string, { body: string; bodyHtml?: string }>
  >({});
  const autoSyncKeyRef = useRef<Set<string>>(new Set());
  const isDesktopSplit = useMinWidthMd();

  const bumpMail = () => setMailRevision((n) => n + 1);

  const syncInbox = useCallback(
    async (opts?: { quiet?: boolean }) => {
      if (!primaryAccount) return null;
      setSyncing(true);
      try {
        const result = await runMailInboxSync(
          activeWorkspace.id,
          primaryAccount.id,
          opts?.quiet
            ? undefined
            : (text) => setBanner(text),
        );
        if (result.ok) {
          bumpMail();
          if (!opts?.quiet) {
            setBanner(
              `Gmail up to date — ${result.count} messages in this workspace${result.newCount ? ` (+${result.newCount} new)` : ""}.`,
            );
          }
        } else if (!opts?.quiet) {
          setBanner(`Could not sync inbox: ${result.error}`);
        }
        return result;
      } finally {
        setSyncing(false);
      }
    },
    [activeWorkspace.id, primaryAccount],
  );

  useEffect(() => {
    for (const m of workspaceMailMessages(activeWorkspace.id)) {
      if (m.fromPhotoUrl) rememberSenderPhoto(m.fromEmail, m.fromPhotoUrl);
    }
  }, [activeWorkspace.id, mailRevision]);

  useEffect(() => {
    const onReconnect = () =>
      setBanner(
        "Profile photos need a new Google permission. Connect Gmail again and accept the prompt — one reconnect is required.",
      );
    window.addEventListener(GOOGLE_RECONNECT_EVENT, onReconnect);
    return () => window.removeEventListener(GOOGLE_RECONNECT_EVENT, onReconnect);
  }, []);

  useEffect(() => {
    setDrafts(loadMailDrafts());
    setMailReady(true);
  }, []);

  useEffect(() => {
    const onStorage = () => {
      bumpMail();
      setDrafts(loadMailDrafts());
    };
    const onDrafts = () => setDrafts(loadMailDrafts());
    window.addEventListener(APP_STORAGE_PURGED, onStorage);
    window.addEventListener(MAIL_STORAGE_EVENT, onStorage);
    window.addEventListener(MAIL_DRAFTS_EVENT, onDrafts);
    return () => {
      window.removeEventListener(APP_STORAGE_PURGED, onStorage);
      window.removeEventListener(MAIL_STORAGE_EVENT, onStorage);
      window.removeEventListener(MAIL_DRAFTS_EVENT, onDrafts);
    };
  }, []);

  useEffect(() => {
    if (searchParams.get("compose") === "1") setComposeOpen(true);
    const error = searchParams.get("error");
    if (error) setBanner(decodeURIComponent(error));

    if (searchParams.get("connected") === "1") {
      void fetch("/api/email/consume-pending", { method: "POST" })
        .then((r) => r.json())
        .then(
          (data: {
            account: null | {
              workspaceId: string;
              displayName: string;
              emailAddress: string;
              accountId?: string;
              avatarUrl?: string;
              syncStatus: string;
            };
          }) => {
            if (
              data.account &&
              data.account.workspaceId === activeWorkspace.id
            ) {
              const acct = data.account;
              const localId = registerConnectedAccount({
                id: acct.accountId,
                displayName: acct.displayName,
                emailAddress: acct.emailAddress,
                avatarUrl: acct.avatarUrl,
                syncStatus:
                  acct.syncStatus === "idle" ? "idle" : "attention_required",
              });
              void runMailInboxSync(activeWorkspace.id, localId)
                .then((sync) => {
                  if (sync.ok) {
                    bumpMail();
                    setBanner(
                      `Gmail connected. ${sync.count} inbox messages loaded.`,
                    );
                  } else {
                    setBanner(`Connected, but sync failed: ${sync.error}`);
                  }
                })
                .catch(() =>
                  setBanner("Gmail connected. Tap Refresh to load inbox."),
                );
            }
          },
        )
        .catch(() => setBanner("Connection finished but could not finalize."));
    }
  }, [searchParams, activeWorkspace.id, registerConnectedAccount]);

  useEffect(() => {
    const threadId = searchParams.get("thread");
    const msgId = searchParams.get("msg");
    if (!threadId && !msgId) return;

    const msgs = workspaceMailMessages(activeWorkspace.id);
    const pick =
      (msgId ? msgs.find((m) => m.id === msgId) : undefined) ??
      (threadId ? msgs.find((m) => m.threadId === threadId) : undefined);
    if (!pick) return;

    setActiveFolder("inbox");
    setSelectedId(pick.id);
    markThreadOpened(activeWorkspace.id, pick.threadId);
    markThreadRead(pick.threadId, activeWorkspace.id);
  }, [searchParams, activeWorkspace.id, mailRevision]);

  useEffect(() => {
    if (activeFolder === "drafts") setDrafts(loadMailDrafts());
    const deepThread = searchParams.get("thread") ?? searchParams.get("msg");
    if (!deepThread) {
      setSelectedId(null);
      setSelectedDraftId(null);
    }
    setPickedThreads([]);
    setInboxFilter("all");
    setListQuery("");
    setActiveAccountId(null);
  }, [activeFolder, composeOpen, activeWorkspace.id, searchParams]);

  const hasAccount = accountsForWorkspace.length > 0;

  useEffect(() => {
    if (!hydrated) return;
    void fetch(
      `/api/email/accounts?workspaceId=${encodeURIComponent(activeWorkspace.id)}`,
    )
      .then((r) => r.json())
      .then(
        (data: {
          scoped?: boolean;
          accounts?: {
            id: string;
            displayName: string;
            emailAddress: string;
            syncStatus: string;
          }[];
        }) => {
          if (!data.scoped) return;
          for (const row of data.accounts ?? []) {
            registerConnectedAccount({
              id: row.id,
              displayName: row.displayName,
              emailAddress: row.emailAddress,
              syncStatus:
                row.syncStatus === "idle" ? "idle" : "attention_required",
            });
          }
        },
      )
      .catch(() => undefined);
  }, [hydrated, activeWorkspace.id, registerConnectedAccount]);

  useEffect(() => {
    if (!primaryAccount) return;
    if (purgeFakeSentMessages(activeWorkspace.id, primaryAccount.id) > 0) {
      bumpMail();
    }
  }, [activeWorkspace.id, primaryAccount?.id]);

  useEffect(() => {
    if (!hydrated || !accountsForWorkspace.length) return;
    for (const account of accountsForWorkspace) {
      const key = `${activeWorkspace.id}:${account.id}`;
      if (autoSyncKeyRef.current.has(key)) continue;
      const hasGmail = workspaceMailMessages(activeWorkspace.id).some(
        (m) => m.accountId === account.id && m.id.startsWith("gmail-"),
      );
      autoSyncKeyRef.current.add(key);
      if (hasGmail) continue;
      void runMailInboxSync(activeWorkspace.id, account.id).then((sync) => {
        if (sync.ok && sync.count > 0) {
          bumpMail();
          setBanner(`Loaded ${sync.count} messages from Gmail.`);
        } else if (!sync.ok && sync.error !== GMAIL_BUSY_NOTICE) {
          setBanner(`Could not load inbox: ${sync.error}`);
        }
      });
    }
  }, [hydrated, accountsForWorkspace, activeWorkspace.id]);

  const workspaceAccountIds = useMemo(
    () => new Set(accountsForWorkspace.map((a) => a.id)),
    [accountsForWorkspace],
  );

  const rawMessages = useMemo(() => {
    if (!hasAccount || activeFolder === "drafts") return [];
    const list = mailMessagesForWorkspace(
      activeWorkspace.id,
      toMailFolder(activeFolder),
    ).filter((m) => workspaceAccountIds.has(m.accountId));
    return activeAccountId
      ? list.filter((m) => m.accountId === activeAccountId)
      : list;
  }, [
    hasAccount,
    activeFolder,
    activeWorkspace.id,
    activeAccountId,
    mailRevision,
    workspaceAccountIds,
  ]);

  const workspaceMail = useMemo(() => {
    const list = workspaceMailMessages(activeWorkspace.id).filter((m) =>
      workspaceAccountIds.has(m.accountId),
    );
    return activeAccountId
      ? list.filter((m) => m.accountId === activeAccountId)
      : list;
  }, [activeWorkspace.id, activeAccountId, mailRevision, workspaceAccountIds]);

  const threadHeads = useMemo(
    () => enrichThreadHeads(rawMessages, workspaceMail),
    [rawMessages, workspaceMail],
  );

  const workspaceDrafts = drafts.filter(
    (d) => !d.workspaceId || d.workspaceId === activeWorkspace.id,
  );

  const selectedDraft = useMemo(
    () => workspaceDrafts.find((d) => d.id === selectedDraftId) ?? null,
    [workspaceDrafts, selectedDraftId],
  );

  useEffect(() => {
    if (activeFolder !== "drafts") return;
    if (!workspaceDrafts.length) {
      setSelectedDraftId(null);
      return;
    }
    const stillThere = workspaceDrafts.some((d) => d.id === selectedDraftId);
    if (!stillThere) {
      if (isDesktopSplit) setSelectedDraftId(workspaceDrafts[0]!.id);
      else setSelectedDraftId(null);
    } else if (!selectedDraftId && isDesktopSplit) {
      setSelectedDraftId(workspaceDrafts[0]!.id);
    }
  }, [activeFolder, workspaceDrafts, selectedDraftId, isDesktopSplit]);

  function startNewDraft() {
    const entry = upsertMailDraft({
      workspaceId: activeWorkspace.id,
      to: "",
      subject: "",
      body: "",
    });
    setDrafts(loadMailDrafts());
    setSelectedDraftId(entry.id);
    setActiveFolder("drafts");
  }

  function handleCompose() {
    if (activeFolder === "drafts") {
      startNewDraft();
      return;
    }
    setComposeOpen(true);
  }

  const openedThreads = useMemo(
    () => openedThreadIds(activeWorkspace.id),
    [activeWorkspace.id, mailRevision, selectedId],
  );

  const counts = useMemo(() => {
    if (!mailReady) {
      return {
        inboxUnread: 0,
        inboxUnopened: 0,
        starredThreads: 0,
        drafts: 0,
      };
    }
    return mailboxCounts(
      activeWorkspace.id,
      workspaceDrafts.length,
      openedThreads,
      activeAccountId,
    );
  }, [
    mailReady,
    activeWorkspace.id,
    workspaceDrafts.length,
    openedThreads,
    activeAccountId,
    mailRevision,
  ]);

  const filteredMessages = useMemo(() => {
    let list = threadHeads;
    if (inboxFilter === "unread") list = list.filter((m) => m.unread);
    if (inboxFilter === "starred") list = list.filter((m) => m.starred);
    const q = listQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((m) => {
        const to =
          activeFolder === "sent" ? parseToField(m.to) : { name: "", email: "" };
        return (
          m.fromName.toLowerCase().includes(q) ||
          m.subject.toLowerCase().includes(q) ||
          formatMailListPreview(m.preview).toLowerCase().includes(q) ||
          to.name.toLowerCase().includes(q) ||
          to.email.toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [threadHeads, inboxFilter, listQuery, activeFolder]);

  const selected = filteredMessages.find((m) => m.id === selectedId) ??
    threadHeads.find((m) => m.id === selectedId) ??
    null;

  const storedThread = selected ? threadMessages(selected.threadId) : [];
  const liveThread =
    selected && syncedThread?.threadId === selected.threadId
      ? syncedThread.messages
      : [];
  const baseThread = mergeMailMessagesById(storedThread, liveThread);

  useEffect(() => {
    const ids = baseThread.map((m) => m.id);
    if (!ids.length) return;
    let cancel = false;
    void loadMailBodies(ids).then((found) => {
      if (!cancel) setBodyOverlay(found);
    });
    return () => {
      cancel = true;
    };
    // Reload bodies when the open thread or mailbox revision changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.threadId, mailRevision, syncedThread]);

  const thread = baseThread.map((m) => {
    const extra = bodyOverlay[m.id];
    if (!extra) return m;
    return {
      ...m,
      body: (extra.body?.length ?? 0) > (m.body?.length ?? 0) ? extra.body : m.body,
      bodyHtml:
        (extra.bodyHtml?.length ?? 0) > (m.bodyHtml?.length ?? 0)
          ? extra.bodyHtml
          : m.bodyHtml,
    };
  });

  useEffect(() => {
    if (activeFolder !== "sent" || !primaryAccount) return;
    let cancel = false;
    void runMailSentSync(activeWorkspace.id, primaryAccount.id).then((result) => {
      if (cancel) return;
      if (result.ok) bumpMail();
      else if (result.error !== GMAIL_BUSY_NOTICE) {
        setBanner(`Could not refresh Sent: ${result.error}`);
      }
    });
    return () => {
      cancel = true;
    };
  }, [activeFolder, primaryAccount?.id, activeWorkspace.id]);

  const executiveFrom = useMemo(() => {
    const email =
      primaryAccount?.emailAddress ??
      activeWorkspace.workEmail ??
      "exec@workspace.local";
    const name = primaryAccount?.displayName ?? activeWorkspace.fullName;
    const photoUrl = usableProfilePhoto(activeWorkspace.avatarUrl);
    return { name, email, photoUrl };
  }, [primaryAccount, activeWorkspace]);

  const openMessage = useCallback(
    (msg: MailMessage) => {
      setSelectedId(msg.id);
      markThreadRead(msg.threadId, activeWorkspace.id);
      markThreadOpened(activeWorkspace.id, msg.threadId);
      void syncThreadReadState(activeWorkspace.id, msg.threadId, true);
      bumpMail();
      if (primaryAccount?.id) {
        const openedThreadId = msg.threadId;
        void runMailThreadSync(
          activeWorkspace.id,
          primaryAccount.id,
          openedThreadId,
        ).then((result) => {
          const messages = (result.messages ?? [])
            .filter(
              (m) => gmailThreadKey(m.threadId) === gmailThreadKey(openedThreadId),
            )
            .map((m) => ({ ...m, threadId: openedThreadId }));
          if (messages.length) {
            setSyncedThread({
              threadId: openedThreadId,
              messages: messages.map((m) => ({ ...m, unread: false })),
            });
          }
          markThreadRead(openedThreadId, activeWorkspace.id);
          void syncThreadReadState(activeWorkspace.id, openedThreadId, true);
          if (result.ok) bumpMail();
          else if (result.error && result.error !== GMAIL_BUSY_NOTICE) {
            setBanner(`Could not load the full conversation: ${result.error}`);
          }
        });
      }
    },
    [activeWorkspace.id, primaryAccount?.id],
  );

  function selectMessage(id: string) {
    const msg =
      threadHeads.find((m) => m.id === id) ??
      workspaceMail.find((m) => m.id === id);
    if (!msg) return;
    openMessage(msg);
  }

  async function movePicked(action: MailMoveAction, threadIds: string[]) {
    const result = await moveMailThreads(activeWorkspace.id, threadIds, action);
    setPickedThreads((prev) => prev.filter((id) => !threadIds.includes(id)));
    const openId = selected?.threadId;
    const movedOpen = Boolean(openId && threadIds.includes(openId));
    const leavesFolder =
      action === "trash" ||
      (action === "archive" && activeFolder !== "archive") ||
      (action === "inbox" && activeFolder !== "inbox");
    if (movedOpen && leavesFolder) setSelectedId(null);
    bumpMail();
    if (!result.ok) setBanner(result.error);
  }

  useEffect(() => {
    if (activeFolder === "drafts" || !filteredMessages.length) return;
    const stillVisible = filteredMessages.some((m) => m.id === selectedId);
    if (!stillVisible && selectedId) {
      if (isDesktopSplit) openMessage(filteredMessages[0]!);
      else setSelectedId(null);
    } else if (!selectedId && isDesktopSplit) {
      openMessage(filteredMessages[0]!);
    }
  }, [
    filteredMessages,
    selectedId,
    activeFolder,
    openMessage,
    isDesktopSplit,
  ]);

  const showListOnMobile =
    activeFolder === "drafts" ? !selectedDraftId : !selectedId;

  return (
    <div className="-m-4 flex h-[calc(100dvh-3.5rem)] min-h-[480px] flex-col lg:-m-6">
      {banner ? (
        <Banner message={banner} onDismiss={() => setBanner(null)} />
      ) : null}

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <MailboxNav
          activeFolder={activeFolder}
          onFolderChange={setActiveFolder}
          hasAccount={hasAccount}
          onCompose={handleCompose}
          hydrated={hydrated}
          accounts={accountsForWorkspace}
          activeAccountId={activeAccountId}
          onAccountChange={setActiveAccountId}
          onConnect={connectGoogle}
          badges={{
            inbox: counts.inboxUnread,
            starred: counts.starredThreads,
            drafts: counts.drafts,
          }}
        />

        <section
          className={cn(
            "flex w-full min-w-0 flex-col border-r border-border bg-surface sm:w-[340px] sm:max-w-[38%] lg:w-[380px] lg:max-w-[420px]",
            !showListOnMobile && "hidden md:flex",
          )}
        >
          {!hasAccount && activeFolder !== "drafts" ? (
            <ConnectEmpty onConnect={connectGoogle} />
          ) : activeFolder === "drafts" ? (
            <DraftsPanel
              drafts={workspaceDrafts}
              selectedDraftId={selectedDraftId}
              onSelectDraft={setSelectedDraftId}
              onCompose={handleCompose}
            />
          ) : (
            <>
              <div className="shrink-0 border-b border-border px-4 py-4">
                <div className="-mx-1 mb-3 flex gap-1 overflow-x-auto lg:hidden">
                  {folders.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      disabled={!hasAccount && f.id !== "drafts"}
                      onClick={() => setActiveFolder(f.id)}
                      className={cn(
                        "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
                        activeFolder === f.id
                          ? "bg-accent text-white"
                          : "bg-background text-muted",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-foreground">
                      {folderTitle(activeFolder)}
                    </h2>
                    {primaryAccount ? (
                      <p className="truncate text-[11px] text-muted">
                        {primaryAccount.emailAddress}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={() => void syncInbox()}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition hover:bg-background hover:text-foreground disabled:opacity-50"
                      aria-label="Refresh inbox"
                      title="Refresh inbox"
                    >
                      <RefreshCw
                        className={cn("h-4 w-4", syncing && "animate-spin")}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={handleCompose}
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white shadow-sm transition hover:bg-accent-deep"
                      aria-label="New message"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                </div>
                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="search"
                    value={listQuery}
                    onChange={(e) => setListQuery(e.target.value)}
                    placeholder="Search messages…"
                    className="w-full rounded-full border border-border bg-background py-2.5 pl-10 pr-3 text-sm text-foreground outline-none ring-accent/30 placeholder:text-muted focus:ring-2"
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {(
                    [
                      ["filter", "all", "All"],
                      ["filter", "unread", "Unread"],
                      ["filter", "starred", "Starred"],
                    ] as const
                  ).map(([, id, label]) => {
                    const n =
                      id === "unread"
                        ? counts.inboxUnread
                        : id === "starred"
                          ? counts.starredThreads
                          : 0;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={activeFolder !== "inbox"}
                        onClick={() => setInboxFilter(id)}
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                          activeFolder === "inbox" && inboxFilter === id
                            ? "bg-accent-soft text-accent-deep"
                            : "text-muted hover:bg-accent-soft/50",
                          activeFolder !== "inbox" && "opacity-40",
                        )}
                      >
                        {label}
                        {n > 0 ? <CountBadge value={n} /> : null}
                      </button>
                    );
                  })}
                  {(
                    [
                      ["folder", "sent", "Sent"],
                      ["folder", "archive", "Archive"],
                    ] as const
                  ).map(([, id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveFolder(id)}
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors",
                        activeFolder === id
                          ? "bg-accent text-white"
                          : "border border-border text-muted hover:bg-background",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMessages.length ? (
                <>
                  {pickedThreads.length > 0 ? (
                    <BulkActionBar
                      count={pickedThreads.length}
                      allSelected={filteredMessages.every((m) =>
                        pickedThreads.includes(m.threadId),
                      )}
                      onToggleAll={() => {
                        const ids = filteredMessages.map((m) => m.threadId);
                        const allOn = ids.every((id) => pickedThreads.includes(id));
                        setPickedThreads(allOn ? [] : [...new Set(ids)]);
                      }}
                      onClear={() => setPickedThreads([])}
                      onMove={(action) =>
                        void movePicked(action, pickedThreads)
                      }
                    />
                  ) : null}
                  <MessageListPanel
                    messages={filteredMessages}
                    selectedId={selectedId}
                    onSelect={selectMessage}
                    folder={toMailFolder(activeFolder)}
                    myEmail={primaryAccount?.emailAddress}
                    pickedThreads={pickedThreads}
                    onToggleThread={(threadId) =>
                      setPickedThreads((prev) =>
                        prev.includes(threadId)
                          ? prev.filter((id) => id !== threadId)
                          : [...prev, threadId],
                      )
                    }
                  />
                </>
              ) : (
                <FolderEmpty
                  folder={activeFolder}
                  hasMail={hasAccount}
                  onSync={hasAccount ? () => void syncInbox() : undefined}
                  syncing={syncing}
                />
              )}
            </>
          )}
        </section>

        <section
          className={cn(
            "min-w-0 flex-1 flex-col",
            showListOnMobile ? "hidden md:flex" : "flex",
          )}
        >
          {hasAccount && activeFolder !== "drafts" ? (
            selected && primaryAccount ? (
              <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
                <button
                  type="button"
                  className="border-b border-border px-4 py-2 text-left text-sm font-medium text-accent md:hidden"
                  onClick={() => setSelectedId(null)}
                >
                  ← Back to messages
                </button>
                <MailConversationPane
                  head={selected}
                  thread={thread}
                  executiveFrom={executiveFrom}
                  accountId={primaryAccount.id}
                  workspaceId={activeWorkspace.id}
                  onThreadSent={bumpMail}
                />
              </div>
            ) : (
              <div className="hidden md:flex md:flex-1 md:flex-col">
                <ConversationPlaceholder />
              </div>
            )
          ) : activeFolder === "drafts" ? (
            <div className="flex h-full min-h-0 flex-col">
              {selectedDraftId ? (
                <button
                  type="button"
                  className="border-b border-border px-4 py-2 text-left text-sm font-medium text-accent md:hidden"
                  onClick={() => setSelectedDraftId(null)}
                >
                  ← Back to drafts
                </button>
              ) : null}
              <MailDraftEditor
                draft={selectedDraft}
                onSaved={(d) => {
                  setDrafts(loadMailDrafts());
                  setSelectedDraftId(d.id);
                }}
                onDeleted={() => {
                  setDrafts(loadMailDrafts());
                  const rest = loadMailDrafts().filter(
                    (d) =>
                      !d.workspaceId || d.workspaceId === activeWorkspace.id,
                  );
                  setSelectedDraftId(rest[0]?.id ?? null);
                }}
                onSent={bumpMail}
              />
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center bg-[var(--pou-bg)] p-8 text-center">
              <Mail className="h-10 w-10 text-muted" />
              <p className="mt-4 text-sm text-muted">
                Connect an account to read mail.
              </p>
            </div>
          )}
        </section>
      </div>

      <ComposeMailDialog
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        onDraftSaved={() => setDrafts(loadMailDrafts())}
        defaultTo={searchParams.get("to") ?? undefined}
        defaultSubject={searchParams.get("subject") ?? undefined}
      />
    </div>
  );
}

function CountBadge({
  value,
  inverted,
}: {
  value: number;
  inverted?: boolean;
}) {
  return (
    <span
      className={cn(
        "min-w-[1.1rem] rounded-full px-1 text-center text-[10px] font-semibold",
        inverted
          ? "bg-white/25 text-white"
          : "bg-accent-soft text-accent-deep",
      )}
    >
      {value > 99 ? "99+" : value}
    </span>
  );
}

function MailboxNav({
  activeFolder,
  onFolderChange,
  hasAccount,
  onCompose,
  hydrated,
  accounts,
  activeAccountId,
  onAccountChange,
  onConnect,
  badges,
}: {
  activeFolder: FolderId;
  onFolderChange: (id: FolderId) => void;
  hasAccount: boolean;
  onCompose: () => void;
  hydrated: boolean;
  accounts: {
    id: string;
    displayName: string;
    emailAddress: string;
    syncStatus: string;
    isPrimary: boolean;
  }[];
  activeAccountId: string | null;
  onAccountChange: (accountId: string | null) => void;
  onConnect: () => void;
  badges: Partial<Record<FolderId, number>>;
}) {
  return (
    <aside className="hidden w-[13.5rem] shrink-0 flex-col border-r border-border bg-[var(--pou-bg)]/80 p-3 lg:flex">
      <button
        type="button"
        onClick={onCompose}
        className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium text-foreground shadow-sm transition hover:border-accent/40 hover:bg-accent-soft/30"
      >
        <PenSquare className="h-4 w-4 text-accent" />
        Compose
      </button>

      <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
        Mailbox
      </p>
      <nav className="flex flex-col gap-1">
        {folders.map((f) => {
          const Icon = f.icon;
          const active = activeFolder === f.id;
          return (
            <button
              key={f.id}
              type="button"
              disabled={!hasAccount && f.id !== "drafts"}
              onClick={() => onFolderChange(f.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                active
                  ? "bg-surface text-foreground shadow-sm"
                  : "text-muted hover:bg-surface/70 hover:text-foreground",
                !hasAccount && f.id !== "drafts" && "cursor-not-allowed opacity-45",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  active ? "text-accent" : "text-muted",
                )}
              />
              <span className="flex-1 text-left">{f.label}</span>
              {(badges[f.id] ?? 0) > 0 ? (
                <CountBadge value={badges[f.id]!} />
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="mt-6 border-t border-border pt-4">
        <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted">
          Inbox
        </p>
        <AccountList
          hydrated={hydrated}
          accounts={accounts}
          activeAccountId={activeAccountId}
          onAccountChange={onAccountChange}
          onConnect={onConnect}
        />
      </div>
    </aside>
  );
}

function BulkActionBar({
  count,
  allSelected,
  onToggleAll,
  onClear,
  onMove,
}: {
  count: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onMove: (action: MailMoveAction) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border bg-accent-soft/40 px-3 py-1.5">
      <input
        type="checkbox"
        checked={allSelected}
        onChange={onToggleAll}
        aria-label="Select all"
        className="h-3.5 w-3.5"
      />
      <span className="mr-1 text-xs font-medium text-foreground">{count} selected</span>
      <button
        type="button"
        onClick={() => onMove("trash")}
        className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700"
      >
        <Trash2 className="h-3 w-3" />
        Delete
      </button>
      <select
        aria-label="Move selected"
        defaultValue=""
        onChange={(e) => {
          const value = e.target.value as MailMoveAction | "";
          e.currentTarget.value = "";
          if (value === "inbox" || value === "archive" || value === "trash") onMove(value);
        }}
        className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-foreground"
      >
        <option value="">Move…</option>
        <option value="inbox">Inbox</option>
        <option value="archive">Archive</option>
        <option value="trash">Trash</option>
      </select>
      <button
        type="button"
        onClick={onClear}
        className="rounded-md px-2 py-1 text-[11px] font-medium text-muted hover:bg-background"
      >
        Clear
      </button>
    </div>
  );
}

function MessageListPanel({
  messages,
  selectedId,
  onSelect,
  folder,
  myEmail,
  pickedThreads,
  onToggleThread,
}: {
  messages: MailMessage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  folder: MailFolder;
  myEmail?: string;
  pickedThreads: string[];
  onToggleThread: (threadId: string) => void;
}) {
  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {messages.map((m) => {
        const row = mailListRowIdentity(m, folder, myEmail);
        const picked = pickedThreads.includes(m.threadId);
        return (
        <li key={m.id} className="flex items-stretch border-b border-border">
          <label className="flex items-start px-2 pt-3">
            <input
              type="checkbox"
              checked={picked}
              onChange={() => onToggleThread(m.threadId)}
              aria-label={`Select ${row.name}`}
              className="mt-0.5 h-3.5 w-3.5 shrink-0"
            />
          </label>
          <button
            type="button"
            onClick={() => onSelect(m.id)}
            className={cn(
              "flex min-w-0 flex-1 gap-2.5 py-2.5 pr-3 text-left transition-colors",
              selectedId === m.id || picked
                ? "bg-accent-soft/45"
                : "hover:bg-background/80",
            )}
          >
            <MailAvatar
              name={row.name}
              email={row.email}
              senderPhotoUrl={row.photoUrl}
              size="xs"
              variant="list"
              className="mt-0.5 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "truncate text-[13px]",
                    m.unread ? "font-semibold text-foreground" : "text-foreground",
                  )}
                >
                  {row.name}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {m.starred ? (
                    <Star
                      className="h-3 w-3 fill-amber-400 text-amber-400"
                      aria-label="Starred"
                    />
                  ) : null}
                  <span className="text-[10px] text-muted">
                    {formatMailRelativeTime(m.receivedAt)}
                  </span>
                </div>
              </div>
              <p className="truncate text-[12px] text-foreground">{m.subject}</p>
              <p className="line-clamp-1 text-[11px] text-muted">
                {formatMailListPreview(m.preview)}
              </p>
              {(m.unread || m.hasAttachment) && (
                <div className="mt-1 flex items-center gap-1">
                  {m.unread ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-label="Unread" />
                  ) : null}
                  {m.hasAttachment ? (
                    <Paperclip className="h-3 w-3 text-muted" aria-label="Attachment" />
                  ) : null}
                </div>
              )}
            </div>
          </button>
        </li>
        );
      })}
    </ul>
  );
}

function ConversationPlaceholder() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-[var(--pou-bg)] px-8 text-center">
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
        <Mail className="mx-auto h-10 w-10 text-accent" />
        <p className="mt-4 text-sm font-medium text-foreground">
          Select a conversation
        </p>
        <p className="mt-1 max-w-xs text-sm text-muted">
          Pick a message to see the thread, attachments, and reply inline — like your
          reference inbox layout.
        </p>
      </div>
    </div>
  );
}

function Banner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div className="mx-1 mb-2 flex items-center justify-between gap-3 rounded-lg border border-border bg-accent-soft/60 px-4 py-2 text-sm">
      <span className="text-foreground">{message}</span>
      <button
        type="button"
        className="text-muted hover:text-foreground"
        onClick={onDismiss}
      >
        Dismiss
      </button>
    </div>
  );
}

function AccountList({
  hydrated,
  accounts,
  activeAccountId,
  onAccountChange,
  onConnect,
}: {
  hydrated: boolean;
  accounts: {
    id: string;
    displayName: string;
    emailAddress: string;
    syncStatus: string;
    isPrimary: boolean;
  }[];
  activeAccountId: string | null;
  onAccountChange: (accountId: string | null) => void;
  onConnect: () => void;
}) {
  if (!hydrated) {
    return <p className="px-2 text-xs text-muted">Loading…</p>;
  }
  if (accounts.length === 0) {
    return (
      <button
        type="button"
        onClick={onConnect}
        className="w-full rounded-xl border border-dashed border-border bg-surface/50 px-2 py-2.5 text-xs font-medium text-accent hover:bg-accent-soft/30"
      >
        Connect account
      </button>
    );
  }
  if (accounts.length === 1) {
    const only = accounts[0]!;
    return (
      <div className="rounded-xl border border-border bg-surface px-2.5 py-2">
        <p className="truncate text-xs font-medium text-foreground">
          {only.emailAddress}
        </p>
        <Link
          href="/settings?tab=integrations"
          className="mt-1 inline-block text-[10px] font-medium text-accent hover:underline"
        >
          Add another inbox
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-1.5 px-1">
      {accounts.length > 1 ? (
        <button
          type="button"
          onClick={() => onAccountChange(null)}
          className={cn(
            "w-full rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors",
            activeAccountId === null
              ? "border-accent/40 bg-accent-soft/50 text-accent-deep"
              : "border-border bg-surface text-muted hover:border-accent/25 hover:text-foreground",
          )}
        >
          All inboxes
        </button>
      ) : null}
      {accounts.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => onAccountChange(a.id)}
          className={cn(
            "w-full rounded-xl border px-2.5 py-2 text-left shadow-sm transition-colors",
            activeAccountId === a.id
              ? "border-accent/40 bg-accent-soft/50"
              : "border-border bg-surface hover:border-accent/25",
          )}
        >
          <p className="flex items-center gap-1 truncate text-xs font-medium text-foreground">
            <span className="truncate">{a.displayName}</span>
            {a.isPrimary ? (
              <span className="shrink-0 rounded bg-accent/15 px-1 py-px text-[9px] font-semibold uppercase text-accent">
                Primary
              </span>
            ) : null}
          </p>
          <p className="truncate text-[10px] text-muted">{a.emailAddress}</p>
        </button>
      ))}
      <p className="px-1 pt-1 text-[10px] leading-snug text-muted">
        Each line is a Gmail inbox for this executive. Tap to filter the list and badges.
      </p>
    </div>
  );
}

function ConnectEmpty({ onConnect }: { onConnect: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div className="rounded-full bg-accent-soft p-4">
        <Mail className="h-8 w-8 text-accent" />
      </div>
      <div>
        <p className="font-semibold text-foreground">Connect Gmail</p>
        <p className="mt-1 max-w-sm text-sm text-muted">
          Link Google for this workspace to load your real inbox.
        </p>
      </div>
      <Button onClick={onConnect}>Connect Google account</Button>
      <Link href="/settings?tab=integrations" className="text-sm text-accent hover:underline">
        Integration settings
      </Link>
    </div>
  );
}

function DraftsPanel({
  drafts,
  selectedDraftId,
  onSelectDraft,
  onCompose,
}: {
  drafts: MailDraft[];
  selectedDraftId: string | null;
  onSelectDraft: (id: string) => void;
  onCompose: () => void;
}) {
  if (drafts.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
        <p className="text-sm text-muted">No drafts saved on this device.</p>
        <Button size="sm" variant="secondary" onClick={onCompose}>
          Compose
        </Button>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-border px-4 py-4">
        <h2 className="text-lg font-semibold text-foreground">Drafts</h2>
        <p className="mt-1 text-[11px] text-muted">
          Unsent messages saved on this device — click one to finish and send.
        </p>
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
        {drafts.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              onClick={() => onSelectDraft(d.id)}
              className={cn(
                "w-full px-4 py-3.5 text-left text-sm transition-colors",
                selectedDraftId === d.id
                  ? "bg-accent-soft/45"
                  : "hover:bg-background/80",
              )}
            >
              <p className="font-medium text-foreground">
                {d.subject || "(No subject)"}
              </p>
              <p className="text-xs text-muted">To: {d.to || "—"}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{d.body}</p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FolderEmpty({
  folder,
  hasMail,
  onSync,
  syncing,
}: {
  folder: FolderId;
  hasMail?: boolean;
  onSync?: () => void;
  syncing?: boolean;
}) {
  const label = folderTitle(folder);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <AlertCircle className="h-6 w-6 text-muted" />
      <p className="text-sm font-medium text-foreground">{label} is empty</p>
      <p className="max-w-md text-sm text-muted">
        {hasMail
          ? folder === "inbox"
            ? "Your Gmail is connected — sync to load messages here."
            : "Try another filter or folder."
          : "Connect Gmail in Settings → Integrations."}
      </p>
      {hasMail && folder === "inbox" && onSync ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={syncing}
          onClick={onSync}
          className="mt-2"
        >
          {syncing ? "Syncing…" : "Sync inbox from Gmail"}
        </Button>
      ) : null}
    </div>
  );
}