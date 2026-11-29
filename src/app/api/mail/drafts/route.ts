import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

/** Moves a Gmail draft to Trash so the next sync does not import it again. */
export async function DELETE(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Gmail is not configured" }, { status: 503 });
  }

  let workspaceId = "";
  let messageId = "";
  try {
    const body = (await request.json()) as {
      workspaceId?: string;
      messageId?: string;
    };
    workspaceId = body.workspaceId?.trim() ?? "";
    messageId = body.messageId?.trim() ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId || !messageId) {
    return NextResponse.json({ ok: true });
  }

  let accessToken = "";
  try {
    accessToken = (await getGmailAccessTokenForWorkspace(workspaceId)).accessToken;
  } catch (e) {
    const message = e instanceof Error ? e.message : "No connected Gmail account";
    return NextResponse.json({ error: message }, { status: 404 });
  }

  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!res.ok && res.status !== 404) {
    const text = await res.text();
    return NextResponse.json(
      { error: text.slice(0, 280) || "Could not delete draft" },
      { status: 502 },
    );
  }
  return NextResponse.json({ ok: true });
}
