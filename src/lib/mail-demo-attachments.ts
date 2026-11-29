import type { AgentAttachment } from "@/lib/agent-attachments";

/** Real attachments only. Missing files stay empty instead of a generated PDF. */
export function resolveMessageAttachments(message: {
  id?: string;
  subject: string;
  hasAttachment: boolean;
  attachments?: AgentAttachment[];
}): AgentAttachment[] {
  if (message.attachments?.length) return message.attachments;
  return [];
}
