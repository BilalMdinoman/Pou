import {
  buildGmailRawMessage,
  fetchGmailRfcMessageId,
  gmailMessageHasSentLabel,
  gmailSendRaw,
  parseGmailThreadId,
} from "@/lib/google/gmail-send";
import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import { parseEmailAddress } from "@/lib/mail-address";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  let body: {
    workspaceId?: string;
    to?: string;
    subject?: string;
    body?: string;
    threadId?: string;
    replyToGmailId?: string;
    replyToRfcMessageId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const workspaceId = body.workspaceId?.trim() ?? "";
  const toRaw = body.to?.trim() ?? "";
  const to = parseEmailAddress(toRaw);
  const subject = body.subject?.trim() ?? "";
  const text = body.body?.trim() ?? "";
  if (!workspaceId || !to || !subject || !text) {
    return NextResponse.json(
      {
        error: !to
          ? "Invalid recipient address"
          : "Missing workspace, recipient, subject, or body",
      },
      { status: 400 },
    );
  }

  try {
    const { accessToken, accountId } =
      await getGmailAccessTokenForWorkspace(workspaceId);

    const { createSupabaseServiceClient } = await import("@/lib/supabase/server");
    const admin = createSupabaseServiceClient();
    const { data: acc } = await admin
      .from("email_accounts")
      .select("email_address, display_name")
      .eq("id", accountId)
      .maybeSingle();

    const fromEmail = acc?.email_address ?? "";
    const fromName = acc?.display_name ?? fromEmail;
    if (!fromEmail) {
      return NextResponse.json({ error: "No sender account" }, { status: 404 });
    }

    let inReplyTo = body.replyToRfcMessageId?.trim();
    let references = inReplyTo;
    if (!inReplyTo && body.replyToGmailId) {
      inReplyTo = await fetchGmailRfcMessageId(accessToken, body.replyToGmailId);
      references = inReplyTo;
    }

    const raw = buildGmailRawMessage({
      fromName,
      fromEmail,
      to,
      subject,
      body: text,
      inReplyTo,
      references,
    });

    const gmailThread = body.threadId
      ? parseGmailThreadId(body.threadId)
      : undefined;

    const sent = await gmailSendRaw(accessToken, raw, gmailThread);

    const inSent = sent.labelIds?.includes("SENT")
      ? true
      : await gmailMessageHasSentLabel(accessToken, sent.id);
    if (!inSent) {
      return NextResponse.json(
        {
          error:
            "Gmail did not accept this send (not in Sent). Reconnect Google with Send permission.",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      gmailId: sent.id,
      gmailThreadId: sent.threadId,
      verified: true,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "send_failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}