import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

type MailMove = "trash" | "archive" | "inbox" | "read" | "unread";

function labelChange(action: MailMove): { add: string[]; remove: string[] } {
  if (action === "trash") return { add: ["TRASH"], remove: ["INBOX"] };
  if (action === "archive") return { add: [], remove: ["INBOX", "TRASH"] };
  if (action === "read") return { add: [], remove: ["UNREAD"] };
  if (action === "unread") return { add: ["UNREAD"], remove: [] };
  return { add: ["INBOX"], remove: ["TRASH"] };
}

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Gmail is not configured" }, { status: 503 });
  }

  let workspaceId = "";
  let gmailIds: string[] = [];
  let action: MailMove = "trash";
  try {
    const body = (await request.json()) as {
      workspaceId?: string;
      gmailIds?: string[];
      action?: MailMove;
    };
    workspaceId = body.workspaceId?.trim() ?? "";
    gmailIds = [...new Set((body.gmailIds ?? []).map((id) => id.trim()).filter(Boolean))];
    action = body.action ?? "trash";
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId || !gmailIds.length) {
    return NextResponse.json({ ok: true, updated: 0 });
  }
  if (
    action !== "trash" &&
    action !== "archive" &&
    action !== "inbox" &&
    action !== "read" &&
    action !== "unread"
  ) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  let accessToken = "";
  try {
    accessToken = (await getGmailAccessTokenForWorkspace(workspaceId)).accessToken;
  } catch (e) {
    const message = e instanceof Error ? e.message : "No connected Gmail account";
    return NextResponse.json({ error: message }, { status: 404 });
  }

  const { add, remove } = labelChange(action);
  let updated = 0;
  for (let i = 0; i < gmailIds.length; i += 100) {
    const ids = gmailIds.slice(i, i + 100);
    const res = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/messages/batchModify",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ids,
          ...(add.length ? { addLabelIds: add } : {}),
          ...(remove.length ? { removeLabelIds: remove } : {}),
        }),
      },
    );
    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        { error: text.slice(0, 280) || "Gmail modify failed", updated },
        { status: 502 },
      );
    }
    updated += ids.length;
  }

  return NextResponse.json({ ok: true, updated });
}
