import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import {
  deleteGoogleEvent,
  pullGoogleEvents,
  pushGoogleEvent,
} from "@/lib/google/gcal-sync";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import type { CalendarEvent } from "@/lib/types/records";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ error: "Google is not configured" }, { status: 503 });
  }

  let workspaceId = "";
  let action: "pull" | "push" | "delete" = "pull";
  let event: CalendarEvent | undefined;
  let link: { calendarId: string; eventId: string } | null = null;
  try {
    const body = (await request.json()) as {
      workspaceId?: string;
      action?: "pull" | "push" | "delete";
      event?: CalendarEvent;
      link?: { calendarId: string; eventId: string } | null;
    };
    workspaceId = body.workspaceId?.trim() ?? "";
    action = body.action ?? "pull";
    event = body.event;
    link = body.link ?? null;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId required" }, { status: 400 });
  }

  let accessToken = "";
  try {
    accessToken = (await getGmailAccessTokenForWorkspace(workspaceId)).accessToken;
  } catch {
    return NextResponse.json({ ok: true, events: [], connected: false });
  }

  if (action === "pull") {
    const pulled = await pullGoogleEvents(accessToken, workspaceId);
    if (!pulled.ok) {
      return NextResponse.json(
        { ok: false, reconnect: pulled.reconnect, error: pulled.message },
        { status: pulled.reconnect ? 403 : 502 },
      );
    }
    return NextResponse.json({ ok: true, connected: true, events: pulled.events });
  }

  if (action === "delete") {
    if (!link) return NextResponse.json({ ok: true });
    const removed = await deleteGoogleEvent(accessToken, link);
    if (!removed.ok) {
      return NextResponse.json(
        { ok: false, reconnect: removed.reconnect, error: removed.message },
        { status: removed.reconnect ? 403 : 502 },
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (!event) return NextResponse.json({ error: "event required" }, { status: 400 });
  const pushed = await pushGoogleEvent(accessToken, event, link);
  if (!pushed.ok) {
    return NextResponse.json(
      { ok: false, reconnect: pushed.reconnect, error: pushed.message },
      { status: pushed.reconnect ? 403 : 502 },
    );
  }
  return NextResponse.json({ ok: true, link: pushed.link });
}
