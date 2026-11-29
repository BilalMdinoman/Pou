"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import Link from "next/link";

export function AccountAuthSettings() {
  const configured = isSupabaseConfigured();
  const { primaryAccount, connectGoogle } = useEmailAccounts();
  const { operator } = useWorkspace();

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted">
        Status:{" "}
        <span
          className={
            configured
              ? "font-medium text-[var(--pou-success)]"
              : "font-medium text-[var(--pou-warning)]"
          }
        >
          {configured
            ? "Supabase environment variables detected"
            : "Supabase not configured yet"}
        </span>
      </p>
      {primaryAccount ? (
        <p className="text-muted">
          Signed in with Google as{" "}
          <span className="font-medium text-foreground">
            {operator.name || primaryAccount.displayName} ({primaryAccount.emailAddress})
          </span>
          .
        </p>
      ) : (
        <Button type="button" size="sm" onClick={connectGoogle}>
          Sign in with Google
        </Button>
      )}
      {configured ? (
        <p className="text-muted">
          Or use a{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">
            magic link
          </Link>
          .
        </p>
      ) : (
        <p className="break-words text-muted">
          Copy <code className="break-all text-foreground">.env.example</code> to{" "}
          <code className="break-all text-foreground">.env.local</code> and set{" "}
          <code className="break-all text-foreground">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="break-all text-foreground">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>
          .
        </p>
      )}
    </div>
  );
}