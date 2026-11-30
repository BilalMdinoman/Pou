import type { AgentAttachment } from "@/lib/agent-attachments";
import type { AgentMessage } from "@/lib/agent-chat-storage";
import {
  isToolCallResponse,
  type AgentChatApiContext,
  type AgentChatApiRequest,
  type AgentChatApiResponse,
  type AgentTurnRecord,
} from "@/lib/agent-api-types";
import { sanitizeAgentReply } from "@/lib/agent-sanitize-reply";
import type { AgentToolName } from "@/lib/agent-tools-schema";
import {
  executeAgentTool,
  type AgentToolExecutor,
} from "@/lib/agent-tool-executor";
import { loadEmailAccounts } from "@/lib/email-accounts-storage";
import type { CalendarEvent, Contact, Task } from "@/lib/types/records";

const PROTECTED_TOOLS = new Set<AgentToolName>([
  "create_calendar_event",
  "update_calendar_event",
  "delete_calendar_event",
  "delete_contact",
]);

export type AgentApprovalRequest = {
  token: string;
  name: AgentToolName;
  argsJson: string;
  summary: string;
};

function approvalSummary(name: AgentToolName, argsJson: string) {
  try {
    const args = JSON.parse(argsJson) as Record<string, unknown>;
    if (name === "create_calendar_event") return `Create event “${String(args.title ?? "event")}”`;
    if (name === "update_calendar_event") return `Change event “${String(args.eventTitle ?? "event")}”`;
    if (name === "delete_calendar_event") return `Delete event “${String(args.eventTitle ?? "event")}”`;
    if (name === "delete_contact") return `Delete contact “${String(args.contactName ?? "contact")}”`;
  } catch {
    /* the button still shows the tool name */
  }
  return name;
}

export function buildAgentChatContext(opts: {
  workspaceId: string;
  executiveName: string;
  taskStats: AgentChatApiContext["taskStats"];
  tasks: Task[];
  contacts: Contact[];
  events: CalendarEvent[];
  unreadNotifications?: number;
}): AgentChatApiContext {
  const mailAccounts = loadEmailAccounts()
    .filter((a) => a.workspaceId === opts.workspaceId)
    .map((a) => ({
      displayName: a.displayName,
      emailAddress: a.emailAddress,
      syncStatus: a.syncStatus,
    }));

  return {
    workspaceId: opts.workspaceId,
    executiveName: opts.executiveName,
    taskStats: opts.taskStats,
    integrationNote:
      mailAccounts.length > 0
        ? `Gmail is connected and synced (${mailAccounts.map((a) => a.emailAddress).join(", ")}). Use search_mail to read inbox and sent mail. Do not say email sync is pending or not enabled.`
        : "No Gmail account is connected in Settings. Mail search is unavailable until one is connected.",
    mailAccounts,
    unreadNotifications: opts.unreadNotifications ?? 0,
    tasks: opts.tasks.map((t) => ({
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate,
    })),
    contacts: opts.contacts.map((c) => ({
      fullName: c.fullName,
      email: c.email,
      organization: c.organization,
    })),
    events: opts.events.map((e) => ({
      title: e.title,
      startAt: e.startAt,
      endAt: e.endAt,
      location: e.location,
    })),
  };
}

export class AgentRequestError extends Error {
  readonly code?: "rate_limit";

  constructor(message: string, code?: "rate_limit") {
    super(message);
    this.name = "AgentRequestError";
    this.code = code;
  }
}

function toApiAttachments(attachments: AgentAttachment[]) {
  return attachments.map((a) => ({
    id: a.id,
    kind: a.kind,
    name: a.name,
    mimeType: a.mimeType,
    size: a.size,
    ...(a.kind === "image" ? { dataUrl: a.dataUrl } : {}),
  }));
}

async function postAgent(
  payload: AgentChatApiRequest,
  signal?: AbortSignal,
): Promise<AgentChatApiResponse> {
  const res = await fetch("/api/agent/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const data = (await res.json()) as AgentChatApiResponse;
  if (!res.ok) {
    const message = "error" in data ? data.error : "Agent request failed.";
    const code = "code" in data ? data.code : undefined;
    throw new AgentRequestError(message, code);
  }
  return data;
}

export async function runAgentConversation(opts: {
  context: AgentChatApiContext;
  history: AgentMessage[];
  userText: string;
  attachments: AgentAttachment[];
  getExecutor: () => AgentToolExecutor;
  signal?: AbortSignal;
  onToolRound?: () => void;
  onNeedsApproval?: (request: AgentApprovalRequest) => void;
  refreshContext?: () => AgentChatApiContext;
}): Promise<{ message: string; model: string }> {
  const historyTurns: AgentTurnRecord[] = opts.history
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: m.content }));

  let turns: AgentTurnRecord[] = [...historyTurns];
  let userText: string | undefined = opts.userText;
  let attachments = opts.attachments;
  let context = opts.context;
  for (let round = 0; round < 6; round++) {
    const data = await postAgent(
      {
        context,
        turns,
        userText,
        attachments: toApiAttachments(attachments),
      },
      opts.signal,
    );

    if (isToolCallResponse(data)) {
      opts.onToolRound?.();
      const executor = opts.getExecutor();

      turns = [
        ...turns,
        ...(userText
          ? [{ role: "user" as const, content: userText }]
          : []),
        {
          role: "assistant",
          content: null,
          tool_calls: data.tool_calls,
        },
      ];
      userText = undefined;
      attachments = [];

      for (const call of data.tool_calls) {
        const name = call.function.name as AgentToolName;
        const result = PROTECTED_TOOLS.has(name)
          ? JSON.stringify({
              ok: false,
              needsApproval: true,
              summary: approvalSummary(name, call.function.arguments),
              instruction:
                "The operator must tap Approve. Do not say this action already happened.",
            })
          : await executeAgentTool(name, call.function.arguments, executor);
        if (PROTECTED_TOOLS.has(name)) {
          opts.onNeedsApproval?.({
            token: call.id,
            name,
            argsJson: call.function.arguments,
            summary: approvalSummary(name, call.function.arguments),
          });
        }
        turns.push({
          role: "tool",
          tool_call_id: call.id,
          content: result,
        });
      }

      if (opts.refreshContext) {
        context = opts.refreshContext();
      }
      continue;
    }

    if (!("message" in data)) {
      throw new Error("Unexpected agent response.");
    }

    return {
      message: sanitizeAgentReply(data.message),
      model: data.model,
    };
  }

  throw new Error("Too many tool rounds.");
}