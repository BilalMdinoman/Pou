import { completeGroqAgent } from "@/lib/agent-groq";
import type { GroqTurnMessage } from "@/lib/agent-groq";
import { groqConfigured } from "@/lib/agent-groq";
import { GroqLimitError } from "@/lib/groq-limit";
import type {
  AgentChatApiRequest,
  AgentChatApiResponse,
  AgentTurnRecord,
} from "@/lib/agent-api-types";

function toGroqTurn(t: AgentTurnRecord): GroqTurnMessage {
  if (t.role === "tool") {
    return {
      role: "tool",
      tool_call_id: t.tool_call_id,
      content: t.content,
    };
  }
  if (t.role === "assistant" && "tool_calls" in t) {
    return {
      role: "assistant",
      content: t.content ?? null,
      tool_calls: t.tool_calls,
    };
  }
  if (t.role === "user") {
    return { role: "user", content: t.content };
  }
  return { role: "assistant", content: t.content };
}

export async function POST(request: Request) {
  if (!groqConfigured()) {
    return Response.json(
      {
        error:
          "Groq is not configured. Add GROQ_API_KEY to .env.local and restart the dev server.",
      } satisfies AgentChatApiResponse,
      { status: 503 },
    );
  }

  let body: AgentChatApiRequest;
  try {
    body = (await request.json()) as AgentChatApiRequest;
  } catch {
    return Response.json(
      { error: "Invalid request body." } satisfies AgentChatApiResponse,
      { status: 400 },
    );
  }

  let priorTurns: AgentTurnRecord[] = body.turns ?? [];
  if (!priorTurns.length && body.messages?.length) {
    priorTurns = body.messages.map(
      (m): AgentTurnRecord => ({
        role: m.role,
        content: m.content,
      }),
    );
  }

  const turns: GroqTurnMessage[] = priorTurns.map((t) => toGroqTurn(t));

  try {
    const result = await completeGroqAgent({
      context: body.context,
      turns,
      attachments: body.attachments ?? [],
      userText: body.userText,
    });

    if (result.kind === "tool_calls") {
      return Response.json({
        tool_calls: result.tool_calls,
        model: result.model,
      } satisfies AgentChatApiResponse);
    }

    return Response.json({
      message: result.content,
      model: result.model,
    } satisfies AgentChatApiResponse);
  } catch (e) {
    if (e instanceof GroqLimitError) {
      return Response.json(
        { error: e.message, code: "rate_limit" } satisfies AgentChatApiResponse,
        { status: 429 },
      );
    }
    const message =
      e instanceof Error ? e.message : "Could not reach Groq.";
    return Response.json(
      { error: message } satisfies AgentChatApiResponse,
      { status: 502 },
    );
  }
}