import {
  createSupabaseServiceClient,
  isSupabaseServiceConfigured,
} from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json({ accounts: [], scoped: false });
  }

  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId") ?? "";
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId required" }, { status: 400 });
  }

  const admin = createSupabaseServiceClient();
  const { data, error } = await admin
    .from("email_accounts")
    .select(
      "id, display_name, email_address, is_primary, connection_status, sync_status",
    )
    .eq("workspace_id", workspaceId)
    .eq("connection_status", "connected");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    scoped: true,
    accounts: (data ?? []).map((row) => ({
      id: row.id,
      displayName: row.display_name,
      emailAddress: row.email_address,
      isPrimary: row.is_primary,
      syncStatus:
        row.sync_status === "up_to_date" || row.sync_status === "idle"
          ? "idle"
          : "attention_required",
    })),
  });
}