import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const PENDING_COOKIE = "pou-pending-email-account";

export async function POST() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PENDING_COOKIE)?.value;
  if (!raw) {
    return NextResponse.json({ account: null });
  }
  cookieStore.set(PENDING_COOKIE, "", { maxAge: 0, path: "/" });
  try {
    const account = JSON.parse(raw) as {
      workspaceId: string;
      displayName: string;
      emailAddress: string;
      accountId?: string;
      avatarUrl?: string;
      syncStatus: string;
    };
    return NextResponse.json({ account });
  } catch {
    return NextResponse.json({ account: null });
  }
}