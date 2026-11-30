import type { AgentChatApiAttachment, AgentChatApiContext } from "@/lib/agent-api-types";
import { GROQ_AGENT_TOOLS } from "@/lib/agent-tools-schema";
import type { GroqToolCall } from "@/lib/agent-tools-schema";
import { GroqLimitError, isGroqUsageLimit } from "@/lib/groq-limit";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export function groqConfigured() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export function defaultGroqModel() {
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
}

export function visionGroqModel() {
  return process.env.GROQ_VISION_MODEL?.trim() || "qwen/qwen3.8-27b";
}

export type GroqTurnMessage =
  | { role: "user"; content: string | OpenAIContentPart[] }
  | { role: "assistant"; content: string | null; tool_calls?: GroqToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

function buildSystemPrompt(ctx: AgentChatApiContext): string {
  return `You are Pöü, the executive assistant for operator supporting "${ctx.executiveName}" (workspace: ${ctx.workspaceId}).

You are an agent with tools — not a help desk that only explains the UI. Use tools for READ, PREPARE, and EXECUTE actions in this workspace.

Permission model:
- READ: list/search tasks, contacts, events, notifications; search_mail; briefing; operational summary
- PREPARE: suggest_task (needs approval), save_email_draft (not sent). Creating, changing, or deleting a calendar event, and deleting a contact, also wait for the Approve button. Never say those happened until a later tool result says ok true.
- EXECUTE: create/update/complete/cancel tasks; approve suggested tasks; create or update contacts; mark notifications read

Task lifecycle: use suggest_task when inferring work from conversation without explicit "create it"; use create_task when the operator clearly wants it now; approve_suggested_task when they approve a suggestion.

Mail: ${ctx.integrationNote}
When Gmail is connected, call search_mail before you answer anything about an email, a sender, or the inbox. That tool reads synced mail and live Gmail, including messages that just arrived. Explain the sender, subject, and body from the tool result. Never say you lack inbox access, that email sync is pending, or that email sync is not enabled.
save_email_draft only prepares a draft in Mail → Drafts. Do not claim a message was sent.

Calendar: events sync both ways with Google Calendar when this workspace's Google account is connected. A create, change, or delete still waits for Approve.

Workspace snapshot:
${JSON.stringify(
  {
    taskStats: ctx.taskStats,
    unreadNotifications: ctx.unreadNotifications,
    mailAccounts: ctx.mailAccounts,
    tasks: ctx.tasks.slice(0, 40),
    contacts: ctx.contacts.slice(0, 40),
    events: ctx.events.slice(0, 40),
  },
  null,
  0,
)}${
    ctx.mailFocus
      ? ctx.mailFocus.composeOutbound
        ? `

Active compose (operator is writing a NEW outbound email):
- Draft subject: ${ctx.mailFocus.subject}
- Recipient (To): ${ctx.mailFocus.fromName} <${ctx.mailFocus.fromEmail}>
- Sending as: ${ctx.mailFocus.executiveName} <${ctx.mailFocus.executiveEmail}>

Compose context:
${ctx.mailFocus.threadText}

COMPOSE INLINE AGENT (critical):
- They need your answer IN THIS CHAT (ideas, greetings, full drafts). Never call save_email_draft or other tools unless they explicitly ask to create tasks/events.
- NEVER say you saved to Drafts or that Gmail sent the message.
- When they want ideas or a full email, reply in plain text in the chat. For each complete draft use exactly:

Subject: <one line>
Body:
<full message body>

- For multiple options use "Idea 1:", "Idea 2:" then Subject/Body blocks under each.
- If they only want ideas (not a full send), still use Subject/Body so they can tap Insert.
- Do not markdown asterisks.`
        : `

Active mail thread (operator is reading this conversation in Mail):
- Subject: ${ctx.mailFocus.subject}
- External contact: ${ctx.mailFocus.fromName} <${ctx.mailFocus.fromEmail}>
- Replying as: ${ctx.mailFocus.executiveName} <${ctx.mailFocus.executiveEmail}>

Thread:
${ctx.mailFocus.threadText}

MAIL INLINE AGENT (critical):
- The operator is in Mail → thread view with an inline reply box. They need your words IN THE CHAT so they can tap Insert reply or Send.
- NEVER call save_email_draft in this mode. Do not say drafts were saved to Mail → Drafts.
- When asked to draft, write, or reply: output ONLY the email body text in your assistant message (ready to paste). No tool calls for drafting.
- Summarize/explain in plain text when asked.
- Do not claim the email was sent via Gmail. No markdown asterisks.`
      : ""
  }

Reply style:
- Plain text only. No markdown asterisks/underscores/backticks.
- Use • or numbered lines for lists.
- Warm professional tone; occasional fitting emoji (✅ 📅 ✉️) is welcome, not spammy.
- After tools succeed, confirm briefly with what changed.
- Never claim success unless tool result has ok: true.`;
}

function hasVisionInTurns(turns: GroqTurnMessage[]) {
  for (const t of turns) {
    if (t.role === "user" && Array.isArray(t.content)) {
      if (t.content.some((p) => p.type === "image_url")) return true;
    }
  }
  return false;
}

function buildUserContent(
  userText: string,
  attachments: AgentChatApiAttachment[],
): string | OpenAIContentPart[] {
  const fileNote =
    attachments.length > 0
      ? `\n\n[Attachments: ${attachments.map((a) => `${a.name} (${a.kind})`).join(", ")}]`
      : "";

  const images = attachments.filter(
    (a) => a.kind === "image" && a.dataUrl?.startsWith("data:"),
  );

  if (images.length === 0) {
    return `${userText || "Shared attachments"}${fileNote}`;
  }

  const parts: OpenAIContentPart[] = [
    {
      type: "text",
      text: `${userText || "Please look at the attached image(s)."}${fileNote}`,
    },
  ];
  for (const img of images.slice(0, 3)) {
    parts.push({ type: "image_url", image_url: { url: img.dataUrl! } });
  }
  return parts;
}

export type GroqCompletionResult =
  | { kind: "message"; content: string; model: string }
  | { kind: "tool_calls"; tool_calls: GroqToolCall[]; model: string };

type GroqChatJson = {
  choices?: {
    message?: {
      content?: string | null;
      reasoning?: string;
      tool_calls?: GroqToolCall[];
    };
    finish_reason?: string;
  }[];
  error?: { message?: string; code?: string } | string;
};

function groqErrorText(json: GroqChatJson, status: number) {
  const err = json.error;
  if (typeof err === "string" && err.trim()) return err.trim();
  if (err && typeof err === "object") {
    const message = err.message?.trim() ?? "";
    const code = err.code?.trim() ?? "";
    return [message, code].filter(Boolean).join(" ") || `Groq request failed (${status})`;
  }
  return `Groq request failed (${status})`;
}

function groqToolsForContext(ctx: AgentChatApiContext) {
  if (!ctx.mailFocus) return GROQ_AGENT_TOOLS;
  return GROQ_AGENT_TOOLS.filter(
    (t) => t.function.name !== "save_email_draft",
  );
}

function fallbackGroqModel(primary: string) {
  const configured = process.env.GROQ_FALLBACK_MODEL?.trim();
  if (!configured || configured === primary) return null;
  return configured;
}

async function requestGroqCompletion(opts: {
  apiKey: string;
  model: string;
  messages: unknown[];
  tools: ReturnType<typeof groqToolsForContext>;
}): Promise<GroqCompletionResult> {
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      tools: opts.tools,
      tool_choice: "auto",
      temperature: 0.55,
      max_tokens: 1200,
    }),
  });

  let json: GroqChatJson = {};
  try {
    json = (await res.json()) as GroqChatJson;
  } catch {
    json = {};
  }

  if (!res.ok) {
    const raw = groqErrorText(json, res.status);
    if (isGroqUsageLimit(res.status, raw)) throw new GroqLimitError(raw);
    throw new Error(raw);
  }

  const msg = json.choices?.[0]?.message;
  const finish = json.choices?.[0]?.finish_reason;

  if (msg?.tool_calls?.length || finish === "tool_calls") {
    const tool_calls = msg?.tool_calls ?? [];
    if (!tool_calls.length) {
      throw new Error("Groq requested tools but returned none.");
    }
    return { kind: "tool_calls", tool_calls, model: opts.model };
  }

  const content =
    (typeof msg?.content === "string" ? msg.content.trim() : "") ||
    msg?.reasoning?.trim();
  if (!content) {
    throw new Error("Groq returned an empty response.");
  }

  return { kind: "message", content, model: opts.model };
}

export async function completeGroqAgent(opts: {
  context: AgentChatApiContext;
  turns: GroqTurnMessage[];
  attachments: AgentChatApiAttachment[];
  userText?: string;
}): Promise<GroqCompletionResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Groq API key is not configured.");
  }

  const useVision =
    hasVisionInTurns(opts.turns) ||
    opts.attachments.some((a) => a.kind === "image" && a.dataUrl);
  const model = useVision ? visionGroqModel() : defaultGroqModel();

  let turns = [...opts.turns];
  if (opts.userText !== undefined) {
    turns = [
      ...turns,
      {
        role: "user",
        content: buildUserContent(opts.userText, opts.attachments),
      },
    ];
  }

  const groqMessages = [
    { role: "system" as const, content: buildSystemPrompt(opts.context) },
    ...turns,
  ];
  const tools = groqToolsForContext(opts.context);

  try {
    return await requestGroqCompletion({
      apiKey,
      model,
      messages: groqMessages,
      tools,
    });
  } catch (error) {
    const fallback = useVision ? null : fallbackGroqModel(model);
    if (!(error instanceof GroqLimitError) || !fallback) throw error;
    return requestGroqCompletion({
      apiKey,
      model: fallback,
      messages: groqMessages,
      tools,
    });
  }
}