import { LoginForm } from "@/components/auth/login-form";
import Link from "next/link";

export default function LoginPage() {
  return (
    <main className="flex min-h-full flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8 shadow-sm">
        <p className="text-sm font-semibold text-accent">Pöü</p>
        <h1 className="mt-2 text-xl font-semibold text-foreground">
          Operator sign in
        </h1>
        <p className="mt-2 text-sm text-muted">
          Supabase Auth foundation. Full enforcement ships with database-backed
          workspaces.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          <Link href="/" className="text-accent hover:underline">
            Continue to app
          </Link>{" "}
          (local development without auth)
        </p>
      </div>
    </main>
  );
}