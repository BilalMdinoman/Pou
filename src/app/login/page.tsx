import { LoginForm } from "@/components/auth/login-form";
import { PouLogo } from "@/components/brand/pou-mark";
import { Suspense } from "react";

export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <PouLogo className="h-10 w-auto max-w-[180px] shrink-0 rounded-lg object-contain sm:h-12" />
          <h1 className="min-w-0 text-xl font-semibold leading-tight text-foreground">
            Operator sign in
          </h1>
        </div>
        <p className="mt-2 text-sm text-muted">
          Sign in or create an account to open this workspace.
        </p>
        <div className="mt-6">
          <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}