import {
  advanceGmailMailboxList,
  fetchGmailDelta,
  fetchGmailMailbox,
  fetchGmailMessagesByIds,
  fetchGmailSentRecent,
  fetchGmailThread,
  type GmailListCursors,
} from "@/lib/google/gmail-sync";
import { parseGmailThreadId } from "@/lib/google/gmail-send";
import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import {
  createSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import type { MailFolder, MailMessage } from "@/lib/mail-messages-storage";
import { NextResponse } from "next/server";

export const maxDuration = 300;

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { error: "Google OAuth or Supabase service role not configured" },
      { status: 503 },
    );
  }

  let workspaceId: string;
  let storageWorkspaceId: string;
  let mode: "delta" | "list" | "fetch" | "legacy" | "thread" | "sent" = "legacy";
  let cursors: GmailListCursors = {};
  let fetchRefs: { id: string; threadId: string; folder?: string }[] = [];
  let knownGmailIds: string[] = [];
  let pouThreadId: string | undefined;
  let requestedAccountId: string | undefined;

  try {
    const body = (await request.json()) as {
      workspaceId?: string;
      storageWorkspaceId?: string;
      mode?: "delta" | "list" | "fetch" | "legacy" | "thread" | "sent";
      cursors?: GmailListCursors;
      fetchRefs?: { id: string; threadId: string; folder?: string }[];
      knownGmailIds?: string[];
      threadId?: string;
      accountId?: string;
    };
    workspaceId = body.workspaceId ?? "";
    storageWorkspaceId = body.storageWorkspaceId?.trim() || workspaceId;
    requestedAccountId = body.accountId?.trim() || undefined;
    mode = body.mode ?? "legacy";
    cursors = body.cursors ?? {};
    fetchRefs = body.fetchRefs ?? [];
    knownGmailIds = body.knownGmailIds ?? [];
    pouThreadId = body.threadId;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId required" }, { status: 400 });
  }

  const admin = createSupabaseServiceClient();

  let accessToken: string;
  let accountId: string;
  let emailAddress: string;

  try {
    const token = await getGmailAccessTokenForWorkspace(
      workspaceId,
      requestedAccountId,
    );
    accessToken = token.accessToken;
    accountId = token.accountId;
    const { data: acc } = await admin
      .from("email_accounts")
      .select("email_address")
      .eq("id", accountId)
      .maybeSingle();
    emailAddress = acc?.email_address ?? "";
  } catch (e) {
    const message = e instanceof Error ? e.message : "No connected Gmail account";
    return NextResponse.json({ error: message }, { status: 404 });
  }

  const mailInput = {
    workspaceId: storageWorkspaceId,
    accountId,
    accountEmail: emailAddress,
  };

  try {
    if (mode === "list") {
      const listed = await advanceGmailMailboxList(accessToken, cursors, 4);
      return NextResponse.json({
        accountId,
        emailAddress,
        refs: listed.refs,
        cursors: listed.cursors,
        listComplete: listed.listComplete,
      });
    }

    if (mode === "fetch" && fetchRefs.length) {
      const messages = await fetchGmailMessagesByIds(
        accessToken,
        fetchRefs.map((r) => ({
          id: r.id,
          threadId: r.threadId,
          folder:
            r.folder === "sent"
              ? ("sent" as MailFolder)
              : r.folder === "inbox"
                ? ("inbox" as MailFolder)
                : undefined,
        })),
        mailInput,
        60,
      );
      const tagged = messages.map((m) => ({
        ...m,
        workspaceId: storageWorkspaceId,
      }));
      return NextResponse.json({
        accountId,
        emailAddress,
        messages: tagged,
        count: tagged.length,
      });
    }

    if (mode === "thread" && pouThreadId) {
      const gmailThreadId = parseGmailThreadId(pouThreadId);
      if (!gmailThreadId) {
        return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
      }
      const messages = await fetchGmailThread(
        accessToken,
        gmailThreadId,
        mailInput,
      );
      const tagged = messages.map((m) => ({
        ...m,
        workspaceId: storageWorkspaceId,
      }));
      return NextResponse.json({
        accountId,
        emailAddress,
        messages: tagged,
        count: tagged.length,
      });
    }

    if (mode === "sent") {
      const messages = await fetchGmailSentRecent(accessToken, mailInput, 100);
      const tagged = messages.map((m) => ({
        ...m,
        workspaceId: storageWorkspaceId,
      }));
      return NextResponse.json({
        accountId,
        emailAddress,
        messages: tagged,
        count: tagged.length,
      });
    }

    if (mode === "delta") {
      const known = new Set(knownGmailIds);
      const { messages, drafts } = await fetchGmailDelta(accessToken, mailInput);
      const tagged = messages.map((m) => ({
        ...m,
        workspaceId: storageWorkspaceId,
      }));
      const newCount = tagged.filter(
        (m) => m.gmailId && !known.has(m.gmailId),
      ).length;

      await admin
        .from("email_accounts")
        .update({
          sync_status: "up_to_date",
          updated_at: new Date().toISOString(),
        })
        .eq("id", accountId);

      return NextResponse.json({
        accountId,
        emailAddress,
        messages: tagged,
        drafts,
        count: tagged.length,
        newCount,
        draftCount: drafts.length,
      });
    }

    const { messages, drafts } = await fetchGmailMailbox(accessToken, {
      ...mailInput,
      maxInbox: 2500,
      maxSent: 2000,
      maxDrafts: 200,
    });

    const tagged = messages.map((m) => ({
      ...m,
      workspaceId: storageWorkspaceId,
    })) as MailMessage[];

    await admin
      .from("email_accounts")
      .update({
        sync_status: "up_to_date",
        updated_at: new Date().toISOString(),
      })
      .eq("id", accountId);

    return NextResponse.json({
      accountId,
      emailAddress,
      messages: tagged,
      drafts,
      count: tagged.length,
      draftCount: drafts.length,
      storageWorkspaceId,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "sync_failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}