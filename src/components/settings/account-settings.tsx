"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { friendlyAuthError } from "@/lib/auth-errors";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function AccountAuthSettings() {
  const configured = isSupabaseConfigured();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onPassword(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setPending(true);
    setError(null);
    setSaved(false);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(friendlyAuthError(updateError));
        return;
      }
      setPassword("");
      setSaved(true);
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? { message: err.message } : null));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    if (!configured) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="space-y-4 text-sm">
      <form onSubmit={onPassword} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
          />
        </div>
        {error ? (
          <p className="text-sm text-[var(--pou-error)]" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="sm" disabled={pending || !configured}>
            {pending ? "Saving…" : "Change password"}
          </Button>
          {saved ? (
            <span className="text-sm text-[var(--pou-success)]">Password updated</span>
          ) : null}
        </div>
      </form>
      <Button type="button" variant="secondary" size="sm" onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
