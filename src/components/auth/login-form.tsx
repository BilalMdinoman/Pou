"use client";

import { useEmailAccounts } from "@/components/providers/email-accounts-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const configured = isSupabaseConfigured();
  const { connectGoogle, primaryAccount } = useEmailAccounts();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (signInError) {
        setError(signInError.message);
      } else {
        setMessage("Check your email for the sign-in link.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Button type="button" className="w-full" onClick={connectGoogle}>
        {primaryAccount
          ? `Continue as ${primaryAccount.emailAddress}`
          : "Sign in with Google"}
      </Button>
      {!configured ? (
        <p className="text-sm text-muted">
          Magic-link email needs Supabase keys in .env.local. Google sign-in above is the live account.
        </p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="loginEmail">Email</Label>
        <Input
          id="loginEmail"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      {error ? (
        <p className="text-sm text-[var(--pou-error)]" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-[var(--pou-success)]" role="status">
          {message}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send magic link"}
      </Button>
    </form>
  );
}