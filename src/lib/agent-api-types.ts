import type { AgentAttachment } from "@/lib/agent-attachments";
import type { AgentMessage } from "@/lib/agent-chat-storage";
import type { GroqToolCall } from "@/lib/agent-tools-schema";
import type { CalendarEvent, Contact, Task } from "@/lib/types/records";

export type AgentChatApiContext = {
  executiveName: string;
  workspaceId: string;
  taskStats: {
    open: number;
    dueToday: number;
    overdue: number;
    completed: number;
    suggested: number;
  };
  tasks: Pick<Task, "title" | "status" | "priority" | "dueDate">[];
  contacts: Pick<Contact, "fullName" | "email" | "organization">[];
  events: Pick<CalendarEvent, "title" | "startAt" | "endAt" | "location">[];
  mailAccounts: { displayName: string; emailAddress: string; syncStatus: string }[];
  unreadNotifications: number;
  integrationNote: string;
  /** When set, Pöü is focused on a single mail thread in the Mail UI. */
  mailFocus?: {
    subject: string;
    fromName: string;
    fromEmail: string;
    executiveName: string;
    executiveEmail: string;
    threadText: string;
    /** New outbound compose (not thread reply). */
    composeOutbound?: boolean;
  };
};

export type AgentChatApiAttachment = Pick<
  AgentAttachment,
  "id" | "kind" | "name" | "mimeType" | "size"
> & {
  dataUrl?: string;
};

export type AgentTurnRecord =
  | { role: "user" | "assistant"; content: string }
  | { role: "assistant"; content: string | null; tool_calls: GroqToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type AgentChatApiRequest = {
  context: AgentChatApiContext;
  userText?: string;
  attachments?: AgentChatApiAttachment[];
  turns?: AgentTurnRecord[];
  /** @deprecated use turns + userText */
  messages?: Pick<AgentMessage, "role" | "content">[];
};

export type AgentChatApiResponse =
  | { message: string; model: string }
  | { tool_calls: GroqToolCall[]; model: string }
  | { error: string; code?: "rate_limit" };

export function isToolCallResponse(
  data: AgentChatApiResponse,
): data is { tool_calls: GroqToolCall[]; model: string } {
  return "tool_calls" in data && Array.isArray(data.tool_calls);
}