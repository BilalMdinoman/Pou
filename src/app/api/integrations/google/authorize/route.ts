import { buildGoogleAuthUrl } from "@/lib/google/oauth";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/settings?tab=integrations&error=google_not_configured", request.url),
    );
  }
  return NextResponse.redirect(buildGoogleAuthUrl(workspaceId));
}