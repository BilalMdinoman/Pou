import { createHash } from "crypto";
import { brandLogoForSender } from "@/lib/sender-brand-icons";
import { getGmailAccessTokenForWorkspace } from "@/lib/google/gmail-access";
import { isGoogleOAuthConfigured } from "@/lib/google/config";
import { parseEmailAddress } from "@/lib/mail-address";
import { isSupabaseServiceConfigured } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

type PersonPhoto = {
  url?: string;
  default?: boolean;
  metadata?: { primary?: boolean };
};

type PersonLike = {
  resourceName?: string;
  emailAddresses?: { value?: string }[];
  photos?: PersonPhoto[];
};

const DIRECTORY_TTL_MS = 5 * 60 * 1000;
const LOOKUP_MISS_MS = 60_000;
const lookupMissUntil = new Map<string, number>();
const directoryCache = new Map<
  string,
  { at: number; photos: Map<string, string>; forbidden: boolean }
>();

function photoUrl(person: PersonLike | undefined): string | undefined {
  const photos = (person?.photos ?? []).filter((p) => p.url && !p.default);
  const pick = photos.find((p) => p.metadata?.primary) ?? photos[0];
  const raw = pick?.url?.trim();
  if (!raw) return undefined;
  const absolute = raw.startsWith("//") ? `https:${raw}` : raw;
  return absolute.replace(/=s\d+(-c)?$/, "=s256$1");
}

function indexPerson(map: Map<string, string>, person: PersonLike | undefined) {
  const photo = photoUrl(person);
  if (!photo) return;
  for (const addr of person?.emailAddresses ?? []) {
    const email = parseEmailAddress(addr.value ?? "");
    if (email.includes("@") && !map.has(email)) map.set(email, photo);
  }
}

async function googleGet(accessToken: string, url: string) {
  return fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
}

async function listPeople(
  accessToken: string,
  build: (pageToken?: string) => URL,
  read: (data: Record<string, unknown>) => PersonLike[],
): Promise<{ people: PersonLike[]; forbidden: boolean }> {
  const people: PersonLike[] = [];
  let pageToken: string | undefined;
  let forbidden = false;
  for (let page = 0; page < 3; page++) {
    const res = await googleGet(accessToken, build(pageToken).toString());
    if (res.status === 403) {
      forbidden = true;
      break;
    }
    if (!res.ok) break;
    const data = (await res.json()) as Record<string, unknown>;
    people.push(...read(data));
    pageToken = typeof data.nextPageToken === "string" ? data.nextPageToken : undefined;
    if (!pageToken) break;
  }
  return { people, forbidden };
}

async function loadDirectory(workspaceId: string, accessToken: string) {
  const hit = directoryCache.get(workspaceId);
  if (hit && Date.now() - hit.at < DIRECTORY_TTL_MS) return hit;

  const photos = new Map<string, string>();
  let forbidden = false;

  const connections = await listPeople(
    accessToken,
    (pageToken) => {
      const url = new URL("https://people.googleapis.com/v1/people/me/connections");
      url.searchParams.set("personFields", "photos,names,emailAddresses");
      url.searchParams.set("pageSize", "1000");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      return url;
    },
    (data) => (data.connections as PersonLike[] | undefined) ?? [],
  );
  forbidden = connections.forbidden;
  for (const person of connections.people) indexPerson(photos, person);

  const others = await listPeople(
    accessToken,
    (pageToken) => {
      const url = new URL("https://people.googleapis.com/v1/otherContacts");
      url.searchParams.set("readMask", "emailAddresses,photos,names");
      url.searchParams.set("pageSize", "1000");
      url.searchParams.append("sources", "READ_SOURCE_TYPE_CONTACT");
      url.searchParams.append("sources", "READ_SOURCE_TYPE_PROFILE");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      return url;
    },
    (data) => (data.otherContacts as PersonLike[] | undefined) ?? [],
  );
  if (others.forbidden) forbidden = true;
  for (const person of others.people) indexPerson(photos, person);

  const me = await googleGet(
    accessToken,
    "https://people.googleapis.com/v1/people/me?personFields=photos,names,emailAddresses",
  );
  if (me.ok) indexPerson(photos, (await me.json()) as PersonLike);
  const info = await googleGet(accessToken, "https://www.googleapis.com/oauth2/v2/userinfo");
  if (info.ok) {
    const profile = (await info.json()) as { email?: string; picture?: string };
    const email = parseEmailAddress(profile.email ?? "");
    const picture = profile.picture?.trim();
    if (email.includes("@") && picture && !/default-user/i.test(picture) && !photos.has(email)) {
      photos.set(email, picture);
    }
  }

  const entry = { at: Date.now(), photos, forbidden };
  directoryCache.set(workspaceId, entry);
  return entry;
}

async function lookupOne(accessToken: string, email: string): Promise<string | undefined> {
  const search = new URL("https://people.googleapis.com/v1/people:searchContacts");
  search.searchParams.set("query", email);
  search.searchParams.set("readMask", "emailAddresses,photos,names");
  search.searchParams.set("pageSize", "5");
  search.searchParams.append("sources", "READ_SOURCE_TYPE_CONTACT");
  search.searchParams.append("sources", "READ_SOURCE_TYPE_PROFILE");
  const res = await googleGet(accessToken, search.toString());
  if (res.status === 403) return undefined;
  if (!res.ok) return undefined;
  const data = (await res.json()) as { results?: { person?: PersonLike }[] };
  for (const row of data.results ?? []) {
    const person = row.person;
    const direct = photoUrl(person);
    if (direct) return direct;
    const name = person?.resourceName;
    if (!name) continue;
    const got = await googleGet(
      accessToken,
      `https://people.googleapis.com/v1/${name}?personFields=photos,names,emailAddresses`,
    );
    if (!got.ok) continue;
    const full = photoUrl((await got.json()) as PersonLike);
    if (full) return full;
  }
  return undefined;
}

async function gravatarUrl(email: string): Promise<string | undefined> {
  const hash = createHash("md5").update(parseEmailAddress(email)).digest("hex");
  const url = `https://www.gravatar.com/avatar/${hash}?s=128&d=404`;
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return undefined;
    return url;
  } catch {
    return undefined;
  }
}

export async function POST(request: Request) {
  if (!isGoogleOAuthConfigured() || !isSupabaseServiceConfigured()) {
    return NextResponse.json({ photos: {}, needsReconnect: false });
  }

  let workspaceId = "";
  let emails: string[] = [];
  try {
    const body = (await request.json()) as { workspaceId?: string; emails?: string[] };
    workspaceId = body.workspaceId?.trim() ?? "";
    emails = [
      ...new Set((body.emails ?? []).map((e) => parseEmailAddress(e)).filter((e) => e.includes("@"))),
    ].slice(0, 40);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!workspaceId || !emails.length) {
    return NextResponse.json({ photos: {}, needsReconnect: false });
  }

  let accessToken = "";
  try {
    accessToken = (await getGmailAccessTokenForWorkspace(workspaceId)).accessToken;
  } catch {
    return NextResponse.json({ photos: {}, needsReconnect: false });
  }

  const directory = await loadDirectory(workspaceId, accessToken);
  const photos: Record<string, string> = {};
  const missing: string[] = [];
  for (const email of emails) {
    const known = directory.photos.get(email);
    if (known) photos[email] = known;
    else missing.push(email);
  }

  await Promise.all(
    missing.map(async (email) => {
      const missKey = `${workspaceId}:${email}`;
      if ((lookupMissUntil.get(missKey) ?? 0) > Date.now()) return;
      const person = await lookupOne(accessToken, email);
      if (person) {
        photos[email] = person;
        directory.photos.set(email, person);
        return;
      }
      const gravatar = await gravatarUrl(email);
      if (gravatar) {
        photos[email] = gravatar;
        return;
      }
      const brand = brandLogoForSender(email);
      if (brand) {
        photos[email] = brand;
        return;
      }
      lookupMissUntil.set(missKey, Date.now() + LOOKUP_MISS_MS);
    }),
  );

  return NextResponse.json({ photos, needsReconnect: directory.forbidden });
}
