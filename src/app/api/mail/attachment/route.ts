import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

function decodeB64Url(data: string) {
  const padded = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}

export async function GET(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId") ?? "";
  const messageId = searchParams.get("messageId") ?? "";
  const attachmentId = searchParams.get("attachmentId") ?? "";

  if (!workspaceId || !messageId || !attachmentId) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const { accessToken } = await getGmailAccessTokenForWorkspace(workspaceId);
    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!res.ok) {
      return NextResponse.json(
        { error: await res.text() },
        { status: res.status },
      );
    }
    const payload = (await res.json()) as { data?: string; size?: number };
    if (!payload.data) {
      return NextResponse.json({ error: "Empty attachment" }, { status: 404 });
    }

    const bytes = decodeB64Url(payload.data);
    const mime =
      searchParams.get("mimeType") ?? "application/octet-stream";
    const filename = searchParams.get("filename");

    const headers: HeadersInit = {
      "Content-Type": mime,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=3600",
    };
    if (filename) {
      headers["Content-Disposition"] =
        `inline; filename="${filename.replace(/"/g, "")}"`;
    }

    return new NextResponse(bytes, { status: 200, headers });
  } catch (e) {
    const message = e instanceof Error ? e.message : "attachment_failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}