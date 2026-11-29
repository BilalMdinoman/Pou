import { createSupabaseServiceClient } from "@/lib/supabase/server";

/** Only the workspace that connected this Gmail may use it. */
export async function resolveGmailWorkspaceId(
  preferredWorkspaceId: string,
): Promise<string> {
  const admin = createSupabaseServiceClient();

  const { data: direct } = await admin
    .from("email_accounts")
    .select("workspace_id")
    .eq("workspace_id", preferredWorkspaceId)
    .eq("connection_status", "connected")
    .limit(1);

  if (direct?.length) return preferredWorkspaceId;
  throw new Error("No connected Gmail account");
}