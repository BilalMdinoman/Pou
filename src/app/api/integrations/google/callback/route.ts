import {
  exchangeCodeForTokens,
  fetchGoogleUserEmail,
  parseOAuthState,
} from "@/lib/google/oauth";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import {
  createSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import { NextResponse } from "next/server";

const PENDING_COOKIE = "pou-pending-email-account";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const oauthError = searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/mail?error=${encodeURIComponent(oauthError)}`, origin),
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(new URL("/mail?error=missing_code", origin));
  }
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/settings?tab=integrations&error=google_not_configured", origin),
    );
  }

  const parsed = parseOAuthState(state);
  if (!parsed) {
    return NextResponse.redirect(new URL("/mail?error=invalid_state", origin));
  }

  try {
    const tokens = await exchangeCodeForTokens(code);
    const profile = await fetchGoogleUserEmail(tokens.access_token);
    const displayName = profile.name ?? profile.email;
    const emailAddress = profile.email;

    let syncStatus: "up_to_date" | "attention_required" = "attention_required";

    let supabaseAccountId: string | undefined;

    if (isSupabaseServiceConfigured() && tokens.refresh_token) {
      const admin = createSupabaseServiceClient();
      const { data: existing } = await admin
        .from("email_accounts")
        .select("id")
        .eq("workspace_id", parsed.workspaceId)
        .limit(1);

      const { data: account, error: upsertError } = await admin
        .from("email_accounts")
        .upsert(
          {
            workspace_id: parsed.workspaceId,
            display_name: displayName,
            email_address: emailAddress,
            provider: "google",
            is_primary: !existing?.length,
            connection_status: "connected",
            sync_status: "idle",
            connected_at: new Date().toISOString(),
          },
          { onConflict: "workspace_id,email_address" },
        )
        .select("id")
        .single();

      if (!upsertError && account) {
        supabaseAccountId = account.id;
        await admin.from("email_oauth_credentials").upsert(
          {
            email_account_id: account.id,
            refresh_token: tokens.refresh_token,
            access_token: tokens.access_token,
            expires_at: new Date(
              Date.now() + tokens.expires_in * 1000,
            ).toISOString(),
            scope: tokens.scope,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "email_account_id" },
        );
        syncStatus = "up_to_date";
      }
    }

    const pending = {
      workspaceId: parsed.workspaceId,
      displayName,
      emailAddress,
      accountId: supabaseAccountId,
      avatarUrl: profile.picture?.trim() || undefined,
      syncStatus:
        syncStatus === "up_to_date" ? "idle" : "attention_required",
    };

    const response = NextResponse.redirect(new URL("/mail?connected=1", origin));
    response.cookies.set(PENDING_COOKIE, JSON.stringify(pending), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 120,
      path: "/",
    });
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "oauth_failed";
    return NextResponse.redirect(
      new URL(`/mail?error=${encodeURIComponent(message)}`, origin),
    );
  }
}