import { resolveGmailWorkspaceId } from "@/lib/google/gmail-workspace";
import { refreshGoogleAccessToken } from "@/lib/google/tokens";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

export async function getGmailAccessTokenForWorkspace(
  preferredWorkspaceId: string,
  accountId?: string,
) {
  const workspaceId = await resolveGmailWorkspaceId(preferredWorkspaceId);
  const admin = createSupabaseServiceClient();
  const { data: accounts, error: accErr } = await admin
    .from("email_accounts")
    .select("id, is_primary, connection_status")
    .eq("workspace_id", workspaceId)
    .eq("connection_status", "connected");

  if (accErr) throw new Error(accErr.message);
  const matched = accountId
    ? accounts?.find((a) => a.id === accountId)
    : undefined;
  const account =
    matched ??
    (!accountId || accounts?.length === 1
      ? accounts?.find((a) => a.is_primary) ?? accounts?.[0]
      : undefined) ??
    null;
  if (!account) throw new Error("No connected Gmail account");

  const { data: cred, error: credErr } = await admin
    .from("email_oauth_credentials")
    .select("refresh_token, access_token, expires_at")
    .eq("email_account_id", account.id)
    .maybeSingle();

  if (credErr || !cred?.refresh_token) {
    throw new Error("Missing OAuth credentials for account");
  }

  let accessToken = cred.access_token ?? "";
  const expiresAt = cred.expires_at ? new Date(cred.expires_at).getTime() : 0;
  const needsRefresh = !accessToken || Date.now() > expiresAt - 60_000;

  if (needsRefresh) {
    const fresh = await refreshGoogleAccessToken(cred.refresh_token);
    accessToken = fresh.access_token;
    await admin
      .from("email_oauth_credentials")
      .update({
        access_token: fresh.access_token,
        expires_at: new Date(Date.now() + fresh.expires_in * 1000).toISOString(),
        scope: fresh.scope,
        updated_at: new Date().toISOString(),
      })
      .eq("email_account_id", account.id);
  }

  return {
    accessToken,
    accountId: account.id,
    oauthWorkspaceId: workspaceId,
    requestedWorkspaceId: preferredWorkspaceId,
  };
}