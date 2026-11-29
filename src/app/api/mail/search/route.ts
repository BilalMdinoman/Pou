import { searchGmailLive } from "@/lib/google/gmail-sync";
import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import {
  createSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Gmail is not configured" }, { status: 503 });
  }

  let workspaceId = "";
  let query = "";
  try {
    const body = (await request.json()) as {
      workspaceId?: string;
      query?: string;
    };
    workspaceId = body.workspaceId?.trim() ?? "";
    query = body.query?.trim() ?? "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId || !query) {
    return NextResponse.json({ error: "workspaceId and query are required" }, { status: 400 });
  }

  let accessToken = "";
  let accountId = "";
  let emailAddress = "";
  try {
    const token = await getGmailAccessTokenForWorkspace(workspaceId);
    accessToken = token.accessToken;
    accountId = token.accountId;
    const admin = createSupabaseServiceClient();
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

  try {
    const messages = await searchGmailLive(
      accessToken,
      query,
      { workspaceId, accountId, accountEmail: emailAddress },
      8,
    );
    return NextResponse.json({
      messages: messages.map((m) => ({
        ...m,
        body: m.body.slice(0, 12_000),
        bodyHtml: undefined,
      })),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Gmail search failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
