"use client";

import { ProductionPurge } from "@/components/production/production-purge";
import { AgentChatProvider } from "./agent-chat-provider";
import { EmailAccountsProvider } from "./email-accounts-provider";
import { MailAutoSyncRunner } from "./mail-auto-sync-provider";
import { ThemeProvider } from "./theme-provider";
import { WorkspaceDataProvider } from "./workspace-data-provider";
import { WorkspaceProvider } from "./workspace-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ProductionPurge />
      <WorkspaceProvider>
        <WorkspaceDataProvider>
          <EmailAccountsProvider>
            <MailAutoSyncRunner />
            <AgentChatProvider>{children}</AgentChatProvider>
          </EmailAccountsProvider>
        </WorkspaceDataProvider>
      </WorkspaceProvider>
    </ThemeProvider>
  );
}