import { parseEmailAddress } from "@/lib/mail-address";
import { NextResponse } from "next/server";

/** Proxies Google's contact/profile image for an email (same source Gmail uses for many avatars). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const email = parseEmailAddress(searchParams.get("email") ?? "");
  if (!email || !email.includes("@")) {
    return new NextResponse(null, { status: 400 });
  }

  const profileUrl = `https://www.google.com/s2/photos/profile/${encodeURIComponent(email)}`;
  try {
    const res = await fetch(profileUrl, { redirect: "follow" });
    if (!res.ok) {
      return new NextResponse(null, { status: 404 });
    }
    const contentType = res.headers.get("content-type") ?? "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return new NextResponse(null, { status: 404 });
    }
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength < 200) {
      return new NextResponse(null, { status: 404 });
    }
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=604800",
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}