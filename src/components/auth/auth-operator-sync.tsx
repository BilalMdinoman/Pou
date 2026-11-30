"use client";

import { useWorkspace } from "@/components/providers/workspace-provider";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useEffect } from "react";

/** Keep the header operator aligned with the signed-in account. */
export function AuthOperatorSync() {
  const { hydrated, operator, updateOperator } = useWorkspace();

  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;
    let cancel = false;
    void createSupabaseBrowserClient()
      .auth.getUser()
      .then(({ data }) => {
        if (cancel || !data.user?.email) return;
        const email = data.user.email;
        const display = String(data.user.user_metadata?.display_name ?? "").trim();
        const name = operator.name || display;
        if (operator.email === email && operator.name === name) return;
        updateOperator({
          name,
          email,
          avatarUrl: operator.avatarUrl,
        });
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [hydrated, operator.avatarUrl, operator.email, operator.name, updateOperator]);

  return null;
}
