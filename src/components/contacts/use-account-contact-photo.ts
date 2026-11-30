"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { parseEmailAddress } from "@/lib/mail-address";
import { usableProfilePhoto } from "@/lib/mail-profile-photos";
import type { Contact } from "@/lib/types/records";
import { useEffect, useMemo, useState } from "react";

function personPhoto(url?: string) {
  const photo = usableProfilePhoto(url);
  if (!photo || /s2\/favicons|\/images\/branding|googlelogo/i.test(photo)) return undefined;
  return photo;
}

/**
 * Photo for a contact record that has none: a matching signed-in account
 * picture, otherwise the Gmail profile photo for that email address.
 */
export function useAccountContactPhoto(contacts: Contact[]) {
  const { operator, workspaces, activeWorkspace } = useWorkspace();
  const { accountsForWorkspace } = useEmailAccounts();
  const [remote, setRemote] = useState<Record<string, string>>({});

  const localByEmail = useMemo(() => {
    const map = new Map<string, string>();
    const add = (email?: string, avatar?: string) => {
      const key = parseEmailAddress(email ?? "");
      const photo = usableProfilePhoto(avatar);
      if (!key || !photo || map.has(key)) return;
      map.set(key, photo);
    };
    add(operator.email, operator.avatarUrl);
    for (const workspace of workspaces) add(workspace.workEmail, workspace.avatarUrl);
    for (const account of accountsForWorkspace) {
      add(account.emailAddress, account.avatarUrl);
    }
    return map;
  }, [operator.email, operator.avatarUrl, workspaces, accountsForWorkspace]);

  const needRemoteKey = useMemo(() => {
    const emails: string[] = [];
    for (const contact of contacts) {
      if (usableProfilePhoto(contact.photoUrl)) continue;
      const key = parseEmailAddress(contact.email ?? "");
      if (!key.includes("@") || localByEmail.has(key)) continue;
      emails.push(key);
    }
    return [...new Set(emails)].sort().join("|");
  }, [contacts, localByEmail]);

  useEffect(() => {
    if (!needRemoteKey || !activeWorkspace.id) return;
    let cancel = false;
    const emails = needRemoteKey.split("|");
    const chunks: string[][] = [];
    for (let i = 0; i < emails.length; i += 40) chunks.push(emails.slice(i, i + 40));
    void Promise.all(
      chunks.map((chunk) =>
        fetch("/api/mail/avatars", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId: activeWorkspace.id, emails: chunk }),
        }).then((res) => res.json() as Promise<{ photos?: Record<string, string>; accountPhotos?: Record<string, string> }>),
      ),
    )
      .then((pages) => {
        if (cancel) return;
        const next: Record<string, string> = {};
        for (const data of pages) {
          for (const [email, url] of Object.entries(data.accountPhotos ?? {})) {
            const photo = personPhoto(url);
            if (photo) next[parseEmailAddress(email)] = photo;
          }
          for (const [email, url] of Object.entries(data.photos ?? {})) {
            const key = parseEmailAddress(email);
            if (next[key]) continue;
            const photo = personPhoto(url);
            if (photo) next[key] = photo;
          }
        }
        if (Object.keys(next).length) {
          setRemote((prev) => ({ ...prev, ...next }));
        }
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [needRemoteKey, activeWorkspace.id]);

  return (contact: Pick<Contact, "email" | "photoUrl">) => {
    if (usableProfilePhoto(contact.photoUrl)) return undefined;
    const key = parseEmailAddress(contact.email ?? "");
    if (!key) return undefined;
    return localByEmail.get(key) ?? remote[key];
  };
}
