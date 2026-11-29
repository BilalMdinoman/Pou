import type { AgentAttachment } from "@/lib/agent-attachments";

export function thinkingStepsForMessage(
  text: string,
  attachments: AgentAttachment[],
): string[] {
  if (attachments.length > 0) {
    const hasImage = attachments.some((a) => a.kind === "image");
    const hasAudio = attachments.some((a) => a.kind === "audio");
    if (hasImage && hasAudio) {
      return [
        "Reviewing your attachments",
        "Understanding images and audio",
        "Preparing a response",
      ];
    }
    if (hasImage) {
      return ["Reviewing your images", "Reading what you shared", "Thinking"];
    }
    if (hasAudio) {
      return ["Listening to your voice note", "Processing audio", "Thinking"];
    }
    return ["Reading your files", "Extracting context", "Preparing a response"];
  }

  const lower = text.toLowerCase();
  if (lower.includes("task") || lower.includes("attention") || lower.includes("due")) {
    return ["Reviewing tasks", "Checking priorities and due dates", "Thinking"];
  }
  if (
    lower.includes("calendar") ||
    lower.includes("meeting") ||
    lower.includes("week")
  ) {
    return ["Scanning calendar", "Reviewing upcoming events", "Thinking"];
  }
  if (lower.includes("contact") || lower.includes("who")) {
    return ["Opening contacts", "Matching people in this workspace", "Thinking"];
  }
  if (lower.includes("mail") || lower.includes("email")) {
    return ["Checking mail context", "Reviewing workspace data", "Thinking"];
  }

  return ["Thinking", "Reviewing workspace context", "Preparing a response"];
}

export function thinkingDelayMs(text: string, attachmentCount: number): number {
  const base = attachmentCount > 0 ? 1400 : 900;
  const extra = Math.min(text.length * 12, 900);
  return base + extra;
}