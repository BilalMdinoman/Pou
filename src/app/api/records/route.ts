import type { RecordsSnapshot } from "@/lib/records-storage";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import {
  loadRecordsFromSupabase,
  saveRecordsToSupabase,
} from "@/lib/supabase/records-repository";
import { NextResponse } from "next/server";

export async function GET() {
  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured", source: "local" },
      { status: 503 },
    );
  }
  try {
    const snapshot = await loadRecordsFromSupabase();
    return NextResponse.json({ source: "supabase", ...snapshot });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load records";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!isSupabaseServiceConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 },
    );
  }
  let body: RecordsSnapshot;
  try {
    body = (await request.json()) as RecordsSnapshot;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (
    !body ||
    !Array.isArray(body.tasks) ||
    !Array.isArray(body.contacts) ||
    !Array.isArray(body.notifications) ||
    !Array.isArray(body.events)
  ) {
    return NextResponse.json({ error: "Invalid records snapshot" }, { status: 400 });
  }
  try {
    await saveRecordsToSupabase(body);
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to save records";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}