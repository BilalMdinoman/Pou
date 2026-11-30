"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { friendlyAuthError } from "@/lib/auth-errors";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

export function LoginForm() {
  const configured = isSupabaseConfigured();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { operator, updateOperator } = useWorkspace();
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function destination() {
    const next = searchParams.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) return next;
    return "/";
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!configured) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: name.trim() || undefined },
          },
        });
        if (signUpError) {
          setError(friendlyAuthError(signUpError));
          return;
        }
        if (!data.session) {
          setMessage("Account created. Confirm your email, then sign in.");
          setMode("sign-in");
          return;
        }
        updateOperator({
          name: name.trim() || operator.name,
          email: data.user?.email ?? email.trim(),
          avatarUrl: operator.avatarUrl,
        });
        router.replace(destination());
        router.refresh();
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(friendlyAuthError(signInError));
        return;
      }
      const display = String(data.user?.user_metadata?.display_name ?? "").trim();
      updateOperator({
        name: display || operator.name,
        email: data.user?.email ?? email.trim(),
        avatarUrl: operator.avatarUrl,
      });
      router.replace(destination());
      router.refresh();
    } catch (err) {
      setError(friendlyAuthError(err instanceof Error ? { message: err.message } : null));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 rounded-full border border-border bg-background p-0.5 text-sm">
        <button
          type="button"
          className={
            mode === "sign-in"
              ? "rounded-full bg-accent px-3 py-1.5 font-medium text-white"
              : "rounded-full px-3 py-1.5 text-muted"
          }
          onClick={() => {
            setMode("sign-in");
            setError(null);
            setMessage(null);
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={
            mode === "sign-up"
              ? "rounded-full bg-accent px-3 py-1.5 font-medium text-white"
              : "rounded-full px-3 py-1.5 text-muted"
          }
          onClick={() => {
            setMode("sign-up");
            setError(null);
            setMessage(null);
          }}
        >
          Create account
        </button>
      </div>
      {!configured ? (
        <p className="text-sm text-muted">
          Sign-in needs the Supabase URL and anon key in the environment.
        </p>
      ) : null}
      {mode === "sign-up" ? (
        <div className="space-y-1.5">
          <Label htmlFor="loginName">Display name</Label>
          <Input
            id="loginName"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
          />
        </div>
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
      <div className="space-y-1.5">
        <Label htmlFor="loginPassword">Password</Label>
        <Input
          id="loginPassword"
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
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
      <Button type="submit" className="w-full" disabled={pending || !configured}>
        {pending ? "Please wait…" : mode === "sign-up" ? "Create account" : "Sign in"}
      </Button>
    </form>
  );
}
